import type { Order } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface AtomicOrderParams {
  userId: string;
  serviceId: number;
  serviceName: string;
  link: string;
  quantity: number;
  charge: number;
  ipAddress: string | null;
}

export type AtomicOrderResult =
  | { ok: true; order: Order; newBalance: number }
  | { ok: false; currentBalance: number };

/**
 * Atomically verifies active status + sufficient balance inside a DB transaction
 * using a conditional UPDATE (`balance >= charge`), preventing concurrent race conditions.
 */
export async function createOrderWithAtomicBalance(
  params: AtomicOrderParams
): Promise<AtomicOrderResult> {
  if (!Number.isFinite(params.charge) || params.charge < 0) {
    throw new Error("Invalid order charge");
  }

  return prisma.$transaction(async (tx) => {
    const debit = await tx.user.updateMany({
      where: {
        id: params.userId,
        status: "active",
        balance: { gte: params.charge },
      },
      data: {
        balance: { decrement: params.charge },
      },
    });

    if (debit.count === 0) {
      const current = await tx.user.findUnique({
        where: { id: params.userId },
        select: { balance: true },
      });
      return { ok: false, currentBalance: Number(current?.balance ?? 0) };
    }

    const updatedUser = await tx.user.findUnique({
      where: { id: params.userId },
      select: { balance: true },
    });

    const balanceAfter = Math.max(
      0,
      parseFloat(Number(updatedUser?.balance ?? 0).toFixed(4))
    );
    const balanceBefore = parseFloat((balanceAfter + params.charge).toFixed(4));

    const order = await tx.order.create({
      data: {
        userId: params.userId,
        serviceId: params.serviceId,
        serviceName: params.serviceName,
        link: params.link,
        quantity: params.quantity,
        charge: params.charge,
        remains: params.quantity,
        status: "pending",
        ipAddress: params.ipAddress,
      },
    });

    if (params.charge > 0) {
      await tx.transaction.create({
        data: {
          userId: params.userId,
          type: "purchase",
          amount: params.charge,
          balanceBefore,
          balanceAfter,
          description: `طلب خدمة ${params.serviceName} (${params.quantity.toLocaleString()}) — طلب ${order.id}`,
        },
      });
    }

    return { ok: true, order, newBalance: balanceAfter };
  });
}
