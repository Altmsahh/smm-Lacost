import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import { vodafoneDepositSchema } from "@/lib/validators";
import { getUsdToEgpRate } from "@/lib/exchange-rate";

export async function GET(request: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(request, "funds:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const transactions = await prisma.transaction.findMany({
      where: {
        userId: auth.user.id,
        type: "deposit",
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    return NextResponse.json({ success: true, data: transactions });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(request, "funds:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const user = auth.user;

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

    const { amount, phone, transferredAmount } = validation.data;

    if (Math.abs(amount - transferredAmount) > 0.001) {
      return NextResponse.json(
        {
          code: "AMOUNT_MISMATCH",
          error: "المبلغ المحول مختلف عن المبلغ المضاف",
        },
        { status: 400 }
      );
    }

    // Calculate credited USD on server from the live Binance P2P USDT/EGP rate (+5% bonus >= 500 EGP)
    const rateInfo = await getUsdToEgpRate();
    const baseUsd = amount / (rateInfo.rate || 55.0);
    const totalUsd = amount >= 500 ? baseUsd * 1.05 : baseUsd;
    const creditAmount = parseFloat(totalUsd.toFixed(2));

    // Atomically update balance and create transaction
    const [updatedUser] = await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { balance: { increment: creditAmount } },
      }),
      prisma.transaction.create({
        data: {
          userId: user.id,
          type: "deposit",
          amount: creditAmount,
          balanceBefore: user.balance,
          balanceAfter: user.balance + creditAmount,
          description: `إيداع فودافون كاش (${amount} ج.م = $${creditAmount} دولار بسعر ${rateInfo.rate} ج.م) — المحفظة: ${phone} — المبلغ المحول: ${transferredAmount} ج.م`,
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: "تم تسجيل الإيداع وتحديث الرصيد بنجاح!",
      newBalance: updatedUser.balance,
      transaction: {
        amountEgp: amount,
        transferredAmountEgp: transferredAmount,
        amountUsd: creditAmount,
        exchangeRate: rateInfo.rate,
        exchangeSource: rateInfo.source,
        phone,
        balanceBefore: user.balance,
        balanceAfter: updatedUser.balance,
      },
    });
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

