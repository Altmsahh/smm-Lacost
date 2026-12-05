import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import { adminOrderUpdateSchema, sanitizeSearchInput } from "@/lib/validators";

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status")?.trim() || "all";
    const query = sanitizeSearchInput(searchParams.get("q") || "").trim();

    const whereClause: any = {};
    if (
      status !== "all" &&
      ["pending", "in_progress", "completed", "partial", "cancelled", "refunded"].includes(
        status
      )
    ) {
      whereClause.status = status;
    }

    if (query) {
      const numericId = Number(query);
      whereClause.OR = [
        ...(Number.isInteger(numericId) && numericId > 0 ? [{ id: numericId }] : []),
        { serviceName: { contains: query, mode: "insensitive" } },
        { link: { contains: query, mode: "insensitive" } },
        { user: { username: { contains: query, mode: "insensitive" } } },
        { user: { email: { contains: query, mode: "insensitive" } } },
      ];
    }

    const orders = await prisma.order.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        user: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
        service: {
          select: {
            id: true,
            name: true,
            rate: true,
          },
        },
      },
    });

    return NextResponse.json({ success: true, data: orders });
  } catch (error) {
    console.error("GET /api/admin/orders error:", error);
    return NextResponse.json({ error: "فشل جلب الطلبات" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const body = await req.json();
    const validation = adminOrderUpdateSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "بيانات التحديث غير صالحة" },
        { status: 400 }
      );
    }

    const { orderId, status, startCount, remains } = validation.data;

    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      include: { user: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });
    }

    const shouldRefund =
      (status === "cancelled" || status === "refunded") &&
      existing.status !== "cancelled" &&
      existing.status !== "refunded";

    const updated = await prisma.$transaction(async (tx) => {
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          ...(status !== undefined ? { status } : {}),
          ...(startCount !== undefined ? { startCount } : {}),
          ...(remains !== undefined ? { remains } : {}),
        },
        include: {
          user: { select: { id: true, username: true, email: true } },
        },
      });

      if (shouldRefund && existing.charge > 0) {
        await tx.user.update({
          where: { id: existing.userId },
          data: { balance: { increment: existing.charge } },
        });
        await tx.transaction.create({
          data: {
            userId: existing.userId,
            type: "refund",
            amount: existing.charge,
            balanceBefore: existing.user.balance,
            balanceAfter: existing.user.balance + existing.charge,
            description: `استرداد تلقائي من الإدارة للطلب #${existing.id} (${status})`,
          },
        });
      }

      return updatedOrder;
    });

    return NextResponse.json({
      success: true,
      message: shouldRefund
        ? "تم تحديث حالة الطلب واسترداد الرصيد للعميل بنجاح"
        : "تم تحديث الطلب بنجاح",
      data: updated,
    });
  } catch (error) {
    console.error("PATCH /api/admin/orders error:", error);
    return NextResponse.json({ error: "فشل تحديث الطلب" }, { status: 500 });
  }
}
