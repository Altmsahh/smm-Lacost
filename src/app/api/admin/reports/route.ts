import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const [
      totalUsers,
      activeUsers,
      totalServices,
      activeServices,
      totalOrders,
      pendingOrders,
      inProgressOrders,
      completedOrders,
      cancelledOrders,
      refundedOrders,
      openTickets,
      ordersAgg,
      depositsAgg,
      refundsAgg,
      recentTransactions,
      recentOrders,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { status: "active" } }),
      prisma.service.count(),
      prisma.service.count({ where: { isActive: true } }),
      prisma.order.count(),
      prisma.order.count({ where: { status: "pending" } }),
      prisma.order.count({ where: { status: "in_progress" } }),
      prisma.order.count({ where: { status: "completed" } }),
      prisma.order.count({ where: { status: "cancelled" } }),
      prisma.order.count({ where: { status: "refunded" } }),
      prisma.ticket.count({ where: { status: "open" } }),
      prisma.order.aggregate({ _sum: { charge: true } }),
      prisma.transaction.aggregate({ where: { type: "deposit" }, _sum: { amount: true } }),
      prisma.transaction.aggregate({ where: { type: "refund" }, _sum: { amount: true } }),
      prisma.transaction.findMany({
        orderBy: { createdAt: "desc" },
        take: 15,
        include: { user: { select: { username: true, email: true } } },
      }),
      prisma.order.findMany({
        orderBy: { updatedAt: "desc" },
        take: 15,
        include: { user: { select: { username: true } } },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          totalUsers,
          activeUsers,
          totalServices,
          activeServices,
          totalOrders,
          pendingOrders,
          inProgressOrders,
          completedOrders,
          cancelledOrders,
          refundedOrders,
          openTickets,
          totalRevenueUsd: ordersAgg._sum.charge ?? 0,
          totalDepositsUsd: depositsAgg._sum.amount ?? 0,
          totalRefundsUsd: refundsAgg._sum.amount ?? 0,
        },
        recentTransactions,
        recentOrders,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/reports error:", error);
    return NextResponse.json({ error: "Failed to fetch reports" }, { status: 500 });
  }
}
