import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";

export interface UserNotificationItem {
  id: string;
  kind: "order" | "deposit" | "ticket" | "security";
  title: string;
  body: string;
  href: string;
  createdAt: string;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "dashboard:access");
    if (!auth.authorized) {
      return auth.response;
    }

    const userId = auth.user.id;

    const [userSec, recentOrders, recentTransactions, recentDepositRequests, recentTicketReplies] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, twoFactorEnabled: true, updatedAt: true },
      }),
      prisma.order.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        take: 12,
        select: {
          id: true,
          serviceName: true,
          status: true,
          updatedAt: true,
        },
      }),
      prisma.transaction.findMany({
        where: { userId, type: { in: ["deposit", "refund", "bonus"] } },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          type: true,
          amount: true,
          description: true,
          createdAt: true,
        },
      }),
      prisma.depositRequest.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        take: 10,
        select: {
          id: true,
          amountEgp: true,
          creditAmountUsd: true,
          status: true,
          adminNote: true,
          updatedAt: true,
        },
      }),
      prisma.ticketMessage.findMany({
        where: {
          isStaff: true,
          ticket: { userId },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          body: true,
          createdAt: true,
          ticket: {
            select: { id: true, subject: true },
          },
        },
      }),
    ]);

    const items: UserNotificationItem[] = [];

    for (const ord of recentOrders) {
      const statusText: Record<string, string> = {
        pending: "قيد الانتظار",
        processing: "قيد المعالجة",
        in_progress: "قيد التنفيذ",
        completed: "مكتمل",
        partial: "مكتمل جزئياً",
        cancelled: "ملغي",
        refunded: "تم التعويض",
      };
      items.push({
        id: `order-${ord.id}-${ord.status}`,
        kind: "order",
        title: `تحديث الطلب ${ord.id}`,
        body: `${ord.serviceName} — الحالة الحالية: ${statusText[ord.status] || ord.status}`,
        href: "/orders",
        createdAt: ord.updatedAt.toISOString(),
      });
    }

    for (const dep of recentDepositRequests) {
      const depLabel =
        dep.status === "approved"
          ? `تم اعتماد طلب الإيداع ${dep.id} وإضافة $${dep.creditAmountUsd.toFixed(2)}`
          : dep.status === "rejected"
            ? `تم رفض طلب الإيداع ${dep.id}${dep.adminNote ? ` — السبب: ${dep.adminNote}` : ""}`
            : `طلب الإيداع ${dep.id} (${dep.amountEgp} ج.م) قيد المراجعة`;
      items.push({
        id: `depreq-${dep.id}-${dep.status}`,
        kind: "deposit",
        title:
          dep.status === "approved"
            ? "تم اعتماد الإيداع"
            : dep.status === "rejected"
              ? "طلب إيداع مرفوض"
              : "طلب إيداع قيد المراجعة",
        body: depLabel,
        href: "/add-funds",
        createdAt: dep.updatedAt.toISOString(),
      });
    }

    for (const tx of recentTransactions) {
      items.push({
        id: `tx-${tx.id}`,
        kind: "deposit",
        title:
          tx.type === "deposit"
            ? "إضافة رصيد"
            : tx.type === "refund"
              ? "استرداد رصيد"
              : "رصيد إضافي",
        body: tx.description || `تم إضافة $${tx.amount.toFixed(2)} إلى رصيدك`,
        href: "/add-funds",
        createdAt: tx.createdAt.toISOString(),
      });
    }

    for (const reply of recentTicketReplies) {
      items.push({
        id: `ticket-${reply.id}`,
        kind: "ticket",
        title: `رد جديد من الدعم على التذكرة ${reply.ticket.id}`,
        body: `${reply.ticket.subject}: ${reply.body.slice(0, 120)}`,
        href: `/tickets?ticketId=${reply.ticket.id}`,
        createdAt: reply.createdAt.toISOString(),
      });
    }

    if (userSec?.twoFactorEnabled) {
      items.push({
        id: `security-2fa`,
        kind: "security",
        title: "المصادقة الثنائية مفعّلة",
        body: `حسابك محمي برمز التحقق عبر البريد الإلكتروني (${userSec.email})`,
        href: "/account",
        createdAt: userSec.updatedAt.toISOString(),
      });
    }

    items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return NextResponse.json({
      success: true,
      data: items.slice(0, 30),
    });
  } catch (error) {
    console.error("GET /api/notifications error:", error);
    return NextResponse.json({ error: "فشل تحميل الإشعارات" }, { status: 500 });
  }
}
