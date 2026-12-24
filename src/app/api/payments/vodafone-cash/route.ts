import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import { vodafoneDepositSchema } from "@/lib/validators";
import { getUsdToEgpRate } from "@/lib/exchange-rate";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(request, "funds:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const [depositRequests, legacyTransactions] = await Promise.all([
      prisma.depositRequest.findMany({
        where: { userId: auth.user.id },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.transaction.findMany({
        where: {
          userId: auth.user.id,
          type: "deposit",
          NOT: { description: { contains: "طلب إيداع " } },
        },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
    ]);

    const normalizedRequests = depositRequests.map((req) => ({
      id: req.id,
      method: req.method,
      senderPhone: req.senderPhone,
      amountEgp: req.amountEgp,
      amount: req.creditAmountUsd,
      status: req.status,
      adminNote: req.adminNote,
      description: `طلب شحن ${req.method === "instapay" ? "إنستاباي" : "فودافون كاش"} (${req.amountEgp} ج.م ≈ $${req.creditAmountUsd.toFixed(2)}) — المحفظة: ${req.senderPhone}`,
      createdAt: req.createdAt.toISOString(),
    }));

    const normalizedLegacy = legacyTransactions.map((tx) => ({
      id: tx.id,
      method: "vodafone",
      senderPhone: "",
      amountEgp: 0,
      amount: tx.amount,
      status: "approved" as const,
      adminNote: null,
      description: tx.description,
      createdAt: tx.createdAt.toISOString(),
    }));

    const combined = [...normalizedRequests, ...normalizedLegacy]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 30);

    return NextResponse.json({ success: true, data: combined });
  } catch (error: unknown) {
    console.error("GET /api/payments/vodafone-cash error:", error);
    return NextResponse.json({ error: "تعذر جلب سجل الإيداعات" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(request, "funds:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const user = auth.user;
    const depositLimit = await checkRateLimit(`deposit:user:${user.id}`, {
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!depositLimit.allowed) {
      return rateLimitExceededResponse(
        depositLimit.retryAfterSeconds,
        "تم إرسال عدد كبير من طلبات الإيداع، يرجى الانتظار بضع دقائق"
      );
    }

    const body = await request.json();
    const validation = vodafoneDepositSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error:
            validation.error.issues[0]?.message ||
            "بيانات الإيداع غير صالحة، يرجى مراجعة المبلغ ورقم المحفظة ومبلغ الشحن المحول",
        },
        { status: 400 }
      );
    }

    const { amount, phone, transferredAmount, method } = validation.data;

    if (Math.abs(amount - transferredAmount) > 0.001) {
      return NextResponse.json(
        {
          code: "AMOUNT_MISMATCH",
          error: "المبلغ المحول مختلف عن المبلغ المضاف",
        },
        { status: 400 }
      );
    }

    // Prevent spam / duplicate replay submissions while waiting for Admin review
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    const [pendingCount, duplicatePending] = await Promise.all([
      prisma.depositRequest.count({
        where: { userId: user.id, status: "pending" },
      }),
      prisma.depositRequest.findFirst({
        where: {
          userId: user.id,
          status: "pending",
          senderPhone: phone,
          amountEgp: amount,
          createdAt: { gte: fiveMinutesAgo },
        },
        select: { id: true },
      }),
    ]);

    if (duplicatePending) {
      return NextResponse.json(
        {
          code: "DUPLICATE_PENDING",
          error: "تم إرسال نفس طلب الإيداع بالفعل وهو قيد المراجعة حالياً",
        },
        { status: 409 }
      );
    }

    if (pendingCount >= 5) {
      return NextResponse.json(
        {
          code: "TOO_MANY_PENDING",
          error: "لديك 5 طلبات إيداع قيد المراجعة بالفعل، يرجى انتظار مراجعة الإدارة",
        },
        { status: 429 }
      );
    }

    // Calculate expected USD credit strictly on server using live Binance P2P rate (+5% bonus >= 500 EGP)
    const rateInfo = await getUsdToEgpRate();
    const rate = rateInfo.rate || 55.0;
    const baseUsd = amount / rate;
    const bonusUsd = amount >= 500 ? baseUsd * 0.05 : 0;
    const creditAmountUsd = parseFloat((baseUsd + bonusUsd).toFixed(2));

    // Record as PENDING only — balance is NEVER credited until Admin verifies payment
    const depositRequest = await prisma.depositRequest.create({
      data: {
        userId: user.id,
        method,
        senderPhone: phone,
        amountEgp: amount,
        transferredAmountEgp: transferredAmount,
        exchangeRate: rate,
        bonusUsd: parseFloat(bonusUsd.toFixed(2)),
        creditAmountUsd,
        status: "pending",
      },
    });

    return NextResponse.json(
      {
        success: true,
        status: "pending",
        message:
          "تم استلام طلب الإيداع بنجاح وهو الآن قيد المراجعة من الإدارة، سيتم إضافة الرصيد فور التحقق من وصول التحويل.",
        depositRequest: {
          id: depositRequest.id,
          method: depositRequest.method,
          amountEgp: depositRequest.amountEgp,
          creditAmountUsd: depositRequest.creditAmountUsd,
          exchangeRate: depositRequest.exchangeRate,
          phone: depositRequest.senderPhone,
          status: depositRequest.status,
          createdAt: depositRequest.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Vodafone Cash API error:", error);
    return NextResponse.json(
      {
        code: "TECHNICAL_ERROR",
        error: "انتظر 5 دقائق ثم حاول مرة أخرى",
      },
      { status: 500 }
    );
  }
}
