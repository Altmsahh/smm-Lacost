import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "dashboard:access");
    if (!auth.authorized) {
      return auth.response;
    }

    const userId = auth.user.id;

    // Global server counts across all users
    const totalServerOrders = await prisma.order.count();
    const totalServices = await prisma.service.count({ where: { isActive: true } });
    const totalCompletedServer = await prisma.order.count({ where: { status: "completed" } });

    // User personal stats
    const userTotalOrders = await prisma.order.count({ where: { userId } });
    const userActiveOrders = await prisma.order.count({
      where: {
        userId,
        status: { in: ["pending", "processing", "in_progress"] },
      },
    });
    const userCompletedOrders = await prisma.order.count({
      where: {
        userId,
        status: "completed",
      },
    });
    const spentAgg = await prisma.order.aggregate({
      where: { userId },
      _sum: { charge: true },
    });
    const userTotalSpent = spentAgg._sum.charge ?? 0;

    return NextResponse.json({
      success: true,
      data: {
        totalServerOrders,
        totalServices,
        totalCompletedServer,
        userActiveOrders,
        userCompletedOrders,
        userTotalSpent,
        userTotalOrders,
      },
    });
  } catch (error: any) {
    console.error("GET /api/stats error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch stats" },
      { status: 500 }
    );
  }
}
