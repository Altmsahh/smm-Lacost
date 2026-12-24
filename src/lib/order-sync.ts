import { prisma } from "@/lib/prisma";
import { SMMProviderClient } from "@/lib/provider-api";
import type { OrderStatus } from "@prisma/client";

const SYNC_COOLDOWN_MS = 15_000;
const lastOrderSyncAt = new Map<number, number>();

function mapProviderStatus(rawStatus?: string): OrderStatus | null {
  if (!rawStatus) return null;
  const normalized = rawStatus.trim().toLowerCase().replace(/[\s_-]+/g, "_");
  switch (normalized) {
    case "completed":
    case "complete":
    case "done":
      return "completed";
    case "in_progress":
    case "inprogress":
      return "in_progress";
    case "processing":
      return "processing";
    case "pending":
    case "awaiting":
      return "pending";
    case "partial":
      return "partial";
    case "canceled":
    case "cancelled":
      return "cancelled";
    case "refunded":
      return "refunded";
    default:
      return null;
  }
}

function parseNonNegativeInt(raw?: string | number): number | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.floor(num);
}

/**
 * Syncs active provider-linked orders (status, startCount, remains) so users see live progress & remaining count.
 */
export async function syncOrdersFromProviders(options?: {
  userId?: string;
  force?: boolean;
  limit?: number;
}): Promise<number> {
  const { userId, force = false, limit = 15 } = options || {};
  const now = Date.now();

  const candidates = await prisma.order.findMany({
    where: {
      ...(userId ? { userId } : {}),
      status: { in: ["pending", "processing", "in_progress"] },
      providerOrderId: { not: null },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      service: {
        include: {
          provider: true,
        },
      },
    },
  });

  const toSync = candidates.filter((ord) => {
    if (!ord.providerOrderId || !ord.service?.provider) return false;
    if (force) return true;
    const prev = lastOrderSyncAt.get(ord.id) || 0;
    return now - prev >= SYNC_COOLDOWN_MS;
  });

  if (toSync.length === 0) return 0;

  let updatedCount = 0;

  await Promise.allSettled(
    toSync.map(async (ord) => {
      const provider = ord.service?.provider;
      if (!provider || !ord.providerOrderId) return;

      lastOrderSyncAt.set(ord.id, Date.now());

      const client = new SMMProviderClient(
        provider.url,
        provider.apiKey,
        provider.username || undefined
      );

      const provStatus = await client.getOrderStatus(ord.providerOrderId);
      if (!provStatus || typeof provStatus !== "object") return;

      const mappedStatus = mapProviderStatus(provStatus.status) ?? ord.status;
      const parsedStart = parseNonNegativeInt(provStatus.start_count);
      const parsedRemains = parseNonNegativeInt(provStatus.remains);

      const nextStartCount =
        parsedStart !== null ? parsedStart : (ord.startCount ?? 0);

      let nextRemains = ord.remains ?? ord.quantity;
      if (mappedStatus === "completed") {
        nextRemains = 0;
      } else if (parsedRemains !== null) {
        nextRemains = Math.min(ord.quantity, Math.max(0, parsedRemains));
      }

      const changed =
        mappedStatus !== ord.status ||
        nextStartCount !== (ord.startCount ?? 0) ||
        nextRemains !== (ord.remains ?? 0);

      if (!changed) return;

      const orderCharge = Number(ord.charge);

      const needsFullRefund =
        (mappedStatus === "cancelled" || mappedStatus === "refunded") &&
        ord.status !== "cancelled" &&
        ord.status !== "refunded" &&
        orderCharge > 0;

      const needsPartialRefund =
        mappedStatus === "partial" &&
        ord.status !== "partial" &&
        ord.status !== "cancelled" &&
        ord.status !== "refunded" &&
        nextRemains > 0 &&
        ord.quantity > 0 &&
        orderCharge > 0;

      if (needsFullRefund || needsPartialRefund) {
        await prisma.$transaction(async (tx) => {
          // Atomic conditional claim: only ONE concurrent transaction can transition
          // an order out of a non-refunded state, preventing double refunds.
          const claimed = await tx.order.updateMany({
            where: {
              id: ord.id,
              status: { notIn: ["cancelled", "refunded", "partial"] },
            },
            data: {
              status: mappedStatus,
              startCount: nextStartCount,
              remains: nextRemains,
            },
          });

          if (claimed.count === 0) {
            return;
          }

          const refundAmount = needsFullRefund
            ? orderCharge
            : Math.min(
                orderCharge,
                parseFloat(((orderCharge * nextRemains) / ord.quantity).toFixed(4))
              );

          if (refundAmount > 0) {
            const updatedUser = await tx.user.update({
              where: { id: ord.userId },
              data: { balance: { increment: refundAmount } },
              select: { balance: true },
            });
            const balanceAfter = Number(updatedUser.balance);
            const balanceBefore = parseFloat((balanceAfter - refundAmount).toFixed(4));

            await tx.transaction.create({
              data: {
                userId: ord.userId,
                type: "refund",
                amount: refundAmount,
                balanceBefore,
                balanceAfter,
                description: needsFullRefund
                  ? `Provider ${mappedStatus} refund for order ${ord.id}`
                  : `Provider partial refund (${nextRemains} remaining) for order ${ord.id}`,
              },
            });
          }
        });
      } else {
        await prisma.order.updateMany({
          where: {
            id: ord.id,
            status: { notIn: ["cancelled", "refunded", "partial"] },
          },
          data: {
            status: mappedStatus,
            startCount: nextStartCount,
            remains: nextRemains,
          },
        });
      }

      updatedCount += 1;
    })
  );

  return updatedCount;
}
