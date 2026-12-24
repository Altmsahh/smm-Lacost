import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import {
  adminOrderBulkSchema,
  adminOrderUpdateSchema,
  sanitizeSearchInput,
} from "@/lib/validators";
import { SMMProviderClient } from "@/lib/provider-api";
import { syncOrdersFromProviders } from "@/lib/order-sync";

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

function parseCommaSeparatedTokens(query: string): string[] {
  if (!query.includes(",")) return [];
  return query
    .split(",")
    .map((part) => part.trim().replace(/^#/, ""))
    .filter(Boolean);
}

function parseCommaSeparatedIds(query: string): number[] {
  const tokens = parseCommaSeparatedTokens(query);
  if (tokens.length === 0) return [];
  const ids: number[] = [];
  for (const token of tokens) {
    if (!/^[1-9]\d{0,8}$/.test(token)) return [];
    ids.push(Number(token));
  }
  return Array.from(new Set(ids));
}

function buildOrderSearchWhere(
  rawQuery: string,
  searchBy: OrderSearchBy
): Prisma.OrderWhereInput {
  const query = rawQuery.trim();
  if (!query) return {};

  const strippedHash = query.replace(/^#/, "");
  const numericId = /^[1-9]\d{0,8}$/.test(strippedHash) ? Number(strippedHash) : null;
  const commaIds = parseCommaSeparatedIds(query);
  const commaTokens = parseCommaSeparatedTokens(query);

  switch (searchBy) {
    case "order_id":
      if (commaIds.length > 0) return { id: { in: commaIds } };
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
      if (commaIds.length > 0) {
        return {
          OR: [
            { serviceId: { in: commaIds } },
            { service: { providerServiceId: { in: commaIds } } },
          ],
        };
      }
      return numericId
        ? {
            OR: [
              { serviceId: numericId },
              { service: { providerServiceId: numericId } },
            ],
          }
        : { serviceName: { contains: query, mode: "insensitive" } };
    case "external_id":
      if (commaTokens.length > 0) {
        return { providerOrderId: { in: commaTokens } };
      }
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
          ...(commaIds.length > 0
            ? [
                { id: { in: commaIds } },
                { serviceId: { in: commaIds } },
                { service: { providerServiceId: { in: commaIds } } },
                { providerOrderId: { in: commaIds.map(String) } },
              ]
            : numericId
              ? [
                  { id: numericId },
                  { serviceId: numericId },
                  { service: { providerServiceId: numericId } },
                ]
              : []),
          ...(commaTokens.length > 0 && commaIds.length === 0
            ? [{ providerOrderId: { in: commaTokens } }]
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
  const chargeRange: Prisma.DecimalFilter = {};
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

    await syncOrdersFromProviders({ limit: 15 }).catch((err) => {
      console.error("Admin order sync warning:", err);
    });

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

    await syncOrdersFromProviders({ limit: 15 }).catch((err) => {
      console.error("Admin order sync warning:", err);
    });

    const body = await req.json();

    if (Array.isArray(body?.orderIds)) {
      const bulkValidation = adminOrderBulkSchema.safeParse(body);
      if (!bulkValidation.success) {
        return NextResponse.json(
          { error: bulkValidation.error.issues[0]?.message || "Invalid bulk orders payload" },
          { status: 400 }
        );
      }

      const { orderIds, bulkAction, status: targetStatus } = bulkValidation.data;
      if (bulkAction === "change_status" && !targetStatus) {
        return NextResponse.json(
          { error: "Target status is required for bulk status change" },
          { status: 400 }
        );
      }

      const selectedOrders = await prisma.order.findMany({
        where: { id: { in: orderIds } },
        include: {
          user: true,
          service: {
            include: {
              provider: true,
            },
          },
        },
      });

      if (selectedOrders.length === 0) {
        return NextResponse.json({ error: "No matching orders found" }, { status: 404 });
      }

      let forwardedProviderCount = 0;
      if (bulkAction === "request_refill" || bulkAction === "request_cancel") {
        for (const ord of selectedOrders) {
          if (ord.providerOrderId && ord.service?.provider) {
            try {
              const client = new SMMProviderClient(
                ord.service.provider.url,
                ord.service.provider.apiKey,
                ord.service.provider.username || undefined
              );
              if (bulkAction === "request_refill") {
                await client.requestRefill(ord.providerOrderId);
              } else {
                await client.requestCancel(ord.providerOrderId);
              }
              forwardedProviderCount += 1;
            } catch (provErr) {
              console.error(`Bulk ${bulkAction} provider error for order ${ord.id}:`, provErr);
            }
          }
        }
      }

      let updatedCount = 0;
      let totalRefunded = 0;

      if (bulkAction === "change_status" && targetStatus) {
        const isRefundStatus =
          targetStatus === "cancelled" || targetStatus === "refunded";

        await prisma.$transaction(async (tx) => {
          for (const ord of selectedOrders) {
            if (isRefundStatus) {
              // Atomic conditional transition prevents double refunds on concurrent calls
              const claimed = await tx.order.updateMany({
                where: {
                  id: ord.id,
                  status: { notIn: ["cancelled", "refunded"] },
                },
                data: { status: targetStatus },
              });

              if (claimed.count === 0) {
                continue;
              }

              const ordCharge = Number(ord.charge);
              if (ordCharge > 0) {
                const updatedUser = await tx.user.update({
                  where: { id: ord.userId },
                  data: { balance: { increment: ordCharge } },
                  select: { balance: true },
                });
                const balanceAfter = Number(updatedUser.balance);
                const balanceBefore = parseFloat((balanceAfter - ordCharge).toFixed(4));

                await tx.transaction.create({
                  data: {
                    userId: ord.userId,
                    type: "refund",
                    amount: ordCharge,
                    balanceBefore,
                    balanceAfter,
                    description: `Admin bulk status refund for order ${ord.id} (${targetStatus})`,
                  },
                });
                totalRefunded += ordCharge;
              }
              updatedCount += 1;
            } else {
              await tx.order.update({
                where: { id: ord.id },
                data: {
                  status: targetStatus,
                  ...(targetStatus === "completed" ? { remains: 0 } : {}),
                },
              });
              updatedCount += 1;
            }
          }
        });

        return NextResponse.json({
          success: true,
          message:
            totalRefunded > 0
              ? `${updatedCount} order(s) updated to ${targetStatus} and $${totalRefunded.toFixed(4)} refunded`
              : `${updatedCount} order(s) updated to ${targetStatus}`,
        });
      }

      if (bulkAction === "cancel_refund" || bulkAction === "request_cancel") {
        await prisma.$transaction(async (tx) => {
          for (const ord of selectedOrders) {
            const claimed = await tx.order.updateMany({
              where: {
                id: ord.id,
                status: { notIn: ["cancelled", "refunded"] },
              },
              data: { status: "cancelled" },
            });
            if (claimed.count === 0) {
              continue;
            }
            const ordCharge = Number(ord.charge);
            if (ordCharge > 0) {
              const updatedUser = await tx.user.update({
                where: { id: ord.userId },
                data: { balance: { increment: ordCharge } },
                select: { balance: true },
              });
              const balanceAfter = Number(updatedUser.balance);
              const balanceBefore = parseFloat((balanceAfter - ordCharge).toFixed(4));

              await tx.transaction.create({
                data: {
                  userId: ord.userId,
                  type: "refund",
                  amount: ordCharge,
                  balanceBefore,
                  balanceAfter,
                  description:
                    bulkAction === "request_cancel"
                      ? `Admin cancel request refund for order ${ord.id}`
                      : `Admin bulk cancel & refund for order ${ord.id}`,
                },
              });
              totalRefunded += ordCharge;
            }
            updatedCount += 1;
          }
        });

        const msg =
          bulkAction === "request_cancel"
            ? `Cancel requested for ${selectedOrders.length} order(s) (${forwardedProviderCount} forwarded to provider, ${updatedCount} cancelled & $${totalRefunded.toFixed(4)} refunded)`
            : `${updatedCount} order(s) cancelled and $${totalRefunded.toFixed(4)} refunded`;

        return NextResponse.json({
          success: true,
          message: msg,
        });
      }

      if (bulkAction === "request_refill") {
        await prisma.order.updateMany({
          where: {
            id: { in: selectedOrders.map((o) => o.id) },
            status: { in: ["completed", "partial"] },
          },
          data: { status: "in_progress" },
        });

        return NextResponse.json({
          success: true,
          message: `Refill requested for ${selectedOrders.length} order(s)${
            forwardedProviderCount > 0
              ? ` (${forwardedProviderCount} sent to provider API)`
              : ""
          }`,
        });
      }
    }

    const validation = adminOrderUpdateSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Invalid update payload" },
        { status: 400 }
      );
    }

    const { orderId, status, link, startCount, remains } = validation.data;

    const effectiveRemains =
      status === "completed" && remains === undefined ? 0 : remains;

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id: orderId },
        select: {
          id: true,
          userId: true,
          status: true,
          charge: true,
          quantity: true,
        },
      });

      if (!existing) {
        return null;
      }

      const updateData = {
        ...(status !== undefined ? { status } : {}),
        ...(link !== undefined ? { link: link.trim() } : {}),
        ...(startCount !== undefined ? { startCount } : {}),
        ...(effectiveRemains !== undefined ? { remains: effectiveRemains } : {}),
      };

      const existingCharge = Number(existing.charge);
      const isFullRefundTarget = status === "cancelled" || status === "refunded";
      const isPartialRefundTarget =
        status === "partial" &&
        typeof effectiveRemains === "number" &&
        effectiveRemains > 0 &&
        existing.quantity > 0 &&
        existingCharge > 0;

      let refundAmount = 0;

      if (isFullRefundTarget) {
        const claimed = await tx.order.updateMany({
          where: {
            id: orderId,
            status: { notIn: ["cancelled", "refunded"] },
          },
          data: updateData,
        });

        if (claimed.count === 1 && existingCharge > 0) {
          refundAmount = existingCharge;
        } else if (claimed.count === 0) {
          // Order was already cancelled/refunded — still apply non-refund metadata edits if any
          await tx.order.update({
            where: { id: orderId },
            data: updateData,
          });
        }
      } else if (isPartialRefundTarget) {
        const claimed = await tx.order.updateMany({
          where: {
            id: orderId,
            status: { notIn: ["cancelled", "refunded", "partial"] },
          },
          data: updateData,
        });

        if (claimed.count === 1) {
          refundAmount = Math.min(
            existingCharge,
            parseFloat(
              (
                (existingCharge * Math.min(effectiveRemains, existing.quantity)) /
                existing.quantity
              ).toFixed(4)
            )
          );
        } else {
          await tx.order.update({
            where: { id: orderId },
            data: updateData,
          });
        }
      } else {
        await tx.order.update({
          where: { id: orderId },
          data: updateData,
        });
      }

      if (refundAmount > 0) {
        const updatedUser = await tx.user.update({
          where: { id: existing.userId },
          data: { balance: { increment: refundAmount } },
          select: { balance: true },
        });
        const balanceAfter = Number(updatedUser.balance);
        const balanceBefore = parseFloat((balanceAfter - refundAmount).toFixed(4));

        await tx.transaction.create({
          data: {
            userId: existing.userId,
            type: "refund",
            amount: refundAmount,
            balanceBefore,
            balanceAfter,
            description:
              status === "partial"
                ? `Admin partial refund for order ${existing.id} (remains: ${effectiveRemains})`
                : `Admin auto-refund for order ${existing.id} (${status})`,
          },
        });
      }

      const updatedOrder = await tx.order.findUnique({
        where: { id: orderId },
        include: ORDER_ADMIN_INCLUDE,
      });

      return { updatedOrder, refundAmount };
    });

    if (!result || !result.updatedOrder) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message:
        result.refundAmount > 0
          ? `Order updated and $${result.refundAmount.toFixed(4)} refunded to customer balance`
          : "Order updated successfully",
      data: result.updatedOrder,
    });
  } catch (error) {
    console.error("PATCH /api/admin/orders error:", error);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
