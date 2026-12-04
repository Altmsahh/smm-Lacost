import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { vodafoneDepositSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  try {
    const payload = getSessionFromRequest(request);
    if (!payload || !payload.userId) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
    }

    const transactions = await prisma.transaction.findMany({
      where: {
        userId: payload.userId,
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
    const payload = getSessionFromRequest(request);
    if (!payload || !payload.userId) {
      return NextResponse.json({ error: "جلسة الدخول غير صالحة، يرجى تسجيل الدخول أولاً" }, { status: 401 });
    }

    const body = await request.json();
    const validation = vodafoneDepositSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error:
            validation.error.issues[0]?.message ||
            "بيانات الإيداع غير صالحة، يرجى مراجعة المبلغ ورقم المحفظة ورقم العملية",
        },
        { status: 400 }
      );
    }

    const { amount, phone, transactionRef, amountInUsd } = validation.data;

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
    });

    if (!user) {
      return NextResponse.json({ error: "المستخدم غير موجود" }, { status: 404 });
    }

    // Determine credited amount in USD
    const creditAmount = amountInUsd && typeof amountInUsd === "number" && amountInUsd > 0
      ? parseFloat(amountInUsd.toFixed(2))
      : parseFloat((amount / 50.0).toFixed(2));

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
          description: `إيداع فودافون كاش (${amount} ج.م = $${creditAmount} USD) — المحفظة: ${phone} — رقم العملية: ${transactionRef}`,
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: "تم تسجيل الإيداع وتحديث الرصيد بنجاح!",
      newBalance: updatedUser.balance,
      transaction: {
        amountEgp: amount,
        amountUsd: creditAmount,
        phone,
        transactionRef,
        balanceBefore: user.balance,
        balanceAfter: updatedUser.balance,
      },
    });
  } catch (error) {
    console.error("Vodafone Cash API error:", error);
    return NextResponse.json(
      { error: "حدث خطأ في الخادم أثناء معالجة الإيداع" },
      { status: 500 }
    );
  }
}

