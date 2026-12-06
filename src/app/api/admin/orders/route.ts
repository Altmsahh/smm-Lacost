import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import { adminOrderUpdateSchema, sanitizeSearchInput } from "@/lib/validators";

const VALID_STATUSES = [
  "pending",
  "processing",
  "in_progress",
  "completed",
  "partial",
  "cancelled",
  "refunded",
] as const;

type OrderSearchBy =
  | "all"
  | "order_id"
  | "link"
  | "username"
  | "service_id"
  | "external_id"
  | "provider"
  | "ip_address";

function buildOrderSearchWhere(
  rawQuery: string,
  searchBy: OrderSearchBy
): Prisma.OrderWhereInput {
  const query = rawQuery.trim();
  if (!query) return {};

  const strippedHash = query.replace(/^#/, "");
  const numericId = /^[1-9]\d{0,8}$/.test(strippedHash) ? Number(strippedHash) : null;

  switch (searchBy) {
    case "order_id":
      return numericId ? { id: numericId } : { id: -1 };
    case "link":
      return { link: { contains: query, mode: "insensitive" } };
    case "username":
      return {
        OR: [
          { user: { username: { contains: query, mode: "insensitive" } } },
          { user: { email: { contains: query, mode: "insensitive" } } },
        ],
      };
    case "service_id":
      return numericId
        ? {
            OR: [
              { serviceId: numericId },
              { service: { providerServiceId: numericId } },
            ],
          }
        : { serviceName: { contains: query, mode: "insensitive" } };
    case "external_id":
      return { providerOrderId: { contains: strippedHash, mode: "insensitive" } };
    case "provider":
      return {
        service: {
          provider: {
            name: { contains: query, mode: "insensitive" },
          },
        },
      };
    case "ip_address":
      return { ipAddress: { contains: query, mode: "insensitive" } };
    case "all":
    default:
      return {
        OR: [
          ...(numericId
            ? [
                { id: numericId },
                { serviceId: numericId },
                { service: { providerServiceId: numericId } },
              ]
            : []),
          { link: { contains: query, mode: "insensitive" } },
          { user: { username: { contains: query, mode: "insensitive" } } },
          { user: { email: { contains: query, mode: "insensitive" } } },
          { serviceName: { contains: query, mode: "insensitive" } },
          { providerOrderId: { contains: strippedHash, mode: "insensitive" } },
          { service: { provider: { name: { contains: query, mode: "insensitive" } } } },
          { ipAddress: { contains: query, mode: "insensitive" } },
        ],
      };
  }
}

const ORDER_ADMIN_INCLUDE = {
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
      providerId: true,
      providerServiceId: true,
      provider: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  },
} satisfies Prisma.OrderInclude;

function buildSecondaryFiltersWhere(params: {
  providerId: string;
  serviceId: string;
  mode: string;
  chargeFrom: string;
  chargeTo: string;
}): {
  conditions: Prisma.OrderWhereInput[];
  orderBy: Prisma.OrderOrderByWithRelationInput;
} {
  const conditions: Prisma.OrderWhereInput[] = [];
  const orderBy: Prisma.OrderOrderByWithRelationInput = { createdAt: "desc" };

  if (params.providerId === "local") {
    conditions.push({ service: { providerId: null } });
  } else if (/^[1-9]\d{0,8}$/.test(params.providerId)) {
    conditions.push({ service: { providerId: Number(params.providerId) } });
  }

  if (/^[1-9]\d{0,8}$/.test(params.serviceId)) {
    conditions.push({ serviceId: Number(params.serviceId) });
  }

  if (params.mode === "auto") {
    conditions.push({
      OR: [
        { providerOrderId: { not: null } },
        { service: { providerId: { not: null } } },
      ],
    });
  } else if (params.mode === "manual") {
    conditions.push({
      AND: [
        { providerOrderId: null },
        { service: { providerId: null } },
      ],
    });
  }

  const decimalRegex = /^(?:0|[1-9]\d{0,6})(?:\.\d{1,4})?$/;
  const chargeRange: Prisma.FloatFilter = {};
  if (decimalRegex.test(params.chargeFrom)) {
    chargeRange.gte = Number(params.chargeFrom);
  }
  if (decimalRegex.test(params.chargeTo)) {
    chargeRange.lte = Number(params.chargeTo);
  }
  if (chargeRange.gte !== undefined || chargeRange.lte !== undefined) {
    conditions.push({ charge: chargeRange });
  }

  return { conditions, orderBy };
}

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status")?.trim() || "all";
    const query = sanitizeSearchInput(searchParams.get("q") || "").trim();
    const rawSearchBy = (searchParams.get("searchBy")?.trim() || "all") as OrderSearchBy;
    const providerId = searchParams.get("providerId")?.trim() || "all";
    const serviceId = searchParams.get("serviceId")?.trim() || "all";
    const mode = searchParams.get("mode")?.trim() || "all";
    const chargeFrom = searchParams.get("chargeFrom")?.trim() || "";
    const chargeTo = searchParams.get("chargeTo")?.trim() || "";

    const searchWhere = buildOrderSearchWhere(query, rawSearchBy);
    const { conditions: secondaryConditions, orderBy } = buildSecondaryFiltersWhere({
      providerId,
      serviceId,
      mode,
      chargeFrom,
      chargeTo,
    });

    const baseAndConditions: Prisma.OrderWhereInput[] = [
      ...(Object.keys(searchWhere).length > 0 ? [searchWhere] : []),
      ...secondaryConditions,
    ];

    const baseWhereForCounts: Prisma.OrderWhereInput =
      baseAndConditions.length > 0 ? { AND: baseAndConditions } : {};

    const whereClause: Prisma.OrderWhereInput =
      status !== "all" &&
      (VALID_STATUSES as readonly string[]).includes(status)
        ? {
            AND: [
              ...baseAndConditions,
              { status: status as (typeof VALID_STATUSES)[number] },
            ],
          }
        : baseWhereForCounts;

    const [orders, groupedCounts, providers, services] = await Promise.all([
      prisma.order.findMany({
        where: whereClause,
        orderBy,
        take: 200,
        include: ORDER_ADMIN_INCLUDE,
      }),
      prisma.order.groupBy({
        by: ["status"],
        where: baseWhereForCounts,
        _count: { _all: true },
      }),
      prisma.provider.findMany({
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      prisma.service.findMany({
        select: { id: true, name: true, providerId: true },
        orderBy: { id: "asc" },
      }),
    ]);

    const counts: Record<string, number> = {
      all: 0,
      pending: 0,
      processing: 0,
      in_progress: 0,
      completed: 0,
      partial: 0,
      cancelled: 0,
      refunded: 0,
    };

    for (const row of groupedCounts) {
      counts[row.status] = row._count._all;
      counts.all += row._count._all;
    }

    return NextResponse.json({
      success: true,
      data: orders,
      counts,
      filters: { providers, services },
    });
  } catch (error) {
    console.error("GET /api/admin/orders error:", error);
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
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
        { error: validation.error.issues[0]?.message || "Invalid update payload" },
        { status: 400 }
      );
    }

    const { orderId, status, link, startCount, remains } = validation.data;

    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      include: { user: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const isAlreadyRefunded =
      existing.status === "cancelled" || existing.status === "refunded";

    const shouldFullRefund =
      (status === "cancelled" || status === "refunded") && !isAlreadyRefunded;

    const effectiveRemains =
      status === "completed" && remains === undefined ? 0 : remains;

    const partialRefundAmount =
      status === "partial" &&
      !isAlreadyRefunded &&
      existing.status !== "partial" &&
      typeof effectiveRemains === "number" &&
      effectiveRemains > 0 &&
      existing.quantity > 0 &&
      existing.charge > 0
        ? Math.min(
            existing.charge,
            parseFloat(
              (
                (existing.charge * Math.min(effectiveRemains, existing.quantity)) /
                existing.quantity
              ).toFixed(4)
            )
          )
        : 0;

    const refundAmount = shouldFullRefund ? existing.charge : partialRefundAmount;

    const updated = await prisma.$transaction(async (tx) => {
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          ...(status !== undefined ? { status } : {}),
          ...(link !== undefined ? { link: link.trim() } : {}),
          ...(startCount !== undefined ? { startCount } : {}),
          ...(effectiveRemains !== undefined ? { remains: effectiveRemains } : {}),
        },
        include: ORDER_ADMIN_INCLUDE,
      });

      if (refundAmount > 0) {
        await tx.user.update({
          where: { id: existing.userId },
          data: { balance: { increment: refundAmount } },
        });
        await tx.transaction.create({
          data: {
            userId: existing.userId,
            type: "refund",
            amount: refundAmount,
            balanceBefore: existing.user.balance,
            balanceAfter: existing.user.balance + refundAmount,
            description:
              status === "partial"
                ? `Admin partial refund for order #${existing.id} (remains: ${effectiveRemains})`
                : `Admin auto-refund for order #${existing.id} (${status})`,
          },
        });
      }

      return updatedOrder;
    });

    return NextResponse.json({
      success: true,
      message:
        refundAmount > 0
          ? `Order updated and $${refundAmount.toFixed(4)} refunded to customer balance`
          : "Order updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("PATCH /api/admin/orders error:", error);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
