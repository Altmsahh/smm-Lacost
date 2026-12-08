import { NextRequest, NextResponse } from "next/server";
import type { DepositStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import { adminDepositReviewSchema, sanitizeSearchInput } from "@/lib/validators";

const VALID_DEPOSIT_STATUSES: readonly DepositStatus[] = [
  "pending",
  "approved",
  "rejected",
];

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status")?.trim() || "all";
    const query = sanitizeSearchInput(searchParams.get("q") || "").trim();

    const searchWhere: Prisma.DepositRequestWhereInput = query
      ? {
          OR: [
            ...(/^[1-9]\d{0,8}$/.test(query) ? [{ id: Number(query) }] : []),
            { senderPhone: { contains: query, mode: "insensitive" } },
            { user: { username: { contains: query, mode: "insensitive" } } },
            { user: { email: { contains: query, mode: "insensitive" } } },
          ],
        }
      : {};

    const whereClause: Prisma.DepositRequestWhereInput =
      statusParam !== "all" &&
      (VALID_DEPOSIT_STATUSES as readonly string[]).includes(statusParam)
        ? {
            AND: [
              searchWhere,
              { status: statusParam as DepositStatus },
            ],
          }
        : searchWhere;

    const [requests, groupedCounts] = await Promise.all([
      prisma.depositRequest.findMany({
        where: whereClause,
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        take: 200,
        include: {
          user: {
            select: {
              id: true,
              username: true,
              email: true,
              balance: true,
            },
          },
        },
      }),
      prisma.depositRequest.groupBy({
        by: ["status"],
        where: searchWhere,
        _count: { _all: true },
      }),
    ]);

    const counts: Record<string, number> = {
      all: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
    };

    for (const row of groupedCounts) {
      counts[row.status] = row._count._all;
      counts.all += row._count._all;
    }

    return NextResponse.json({
      success: true,
      data: requests,
      counts,
    });
  } catch (error) {
    console.error("GET /api/admin/deposits error:", error);
    return NextResponse.json({ error: "Failed to fetch deposit requests" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const body = await req.json();
    const validation = adminDepositReviewSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Invalid deposit review payload" },
        { status: 400 }
      );
    }

    const { depositId, action, adminNote, adjustedUsd } = validation.data;

    if (action === "reject") {
      const result = await prisma.depositRequest.updateMany({
        where: { id: depositId, status: "pending" },
        data: {
          status: "rejected",
          adminNote: adminNote || null,
          reviewedById: auth.user.id,
          reviewedAt: new Date(),
        },
      });

      if (result.count === 0) {
        return NextResponse.json(
          { error: "Deposit request not found or already processed" },
          { status: 409 }
        );
      }

      return NextResponse.json({
        success: true,
        message: `Deposit request ${depositId} rejected`,
      });
    }

    // action === "approve": Atomic claim inside transaction prevents double-crediting
    const outcome = await prisma.$transaction(async (tx) => {
      const existing = await tx.depositRequest.findUnique({
        where: { id: depositId },
        include: { user: true },
      });

      if (!existing) {
        return { kind: "not_found" as const };
      }

      const creditUsd =
        typeof adjustedUsd === "number" && adjustedUsd > 0
          ? parseFloat(adjustedUsd.toFixed(2))
          : existing.creditAmountUsd;

      const claimed = await tx.depositRequest.updateMany({
        where: { id: depositId, status: "pending" },
        data: {
          status: "approved",
          creditAmountUsd: creditUsd,
          adminNote: adminNote || null,
          reviewedById: auth.user.id,
          reviewedAt: new Date(),
        },
      });

      if (claimed.count === 0) {
        return { kind: "already_processed" as const };
      }

      const updatedUser = await tx.user.update({
        where: { id: existing.userId },
        data: { balance: { increment: creditUsd } },
        select: { balance: true },
      });

      await tx.transaction.create({
        data: {
          userId: existing.userId,
          type: "deposit",
          amount: creditUsd,
          balanceBefore: existing.user.balance,
          balanceAfter: updatedUser.balance,
          description: `إيداع ${existing.method === "instapay" ? "إنستاباي" : "فودافون كاش"} معتمد (${existing.amountEgp} ج.م = $${creditUsd} دولار بسعر ${existing.exchangeRate} ج.م) — المحفظة: ${existing.senderPhone} — طلب إيداع ${existing.id}`,
        },
      });

      return { kind: "approved" as const, creditUsd, newBalance: updatedUser.balance };
    });

    if (outcome.kind === "not_found") {
      return NextResponse.json({ error: "Deposit request not found" }, { status: 404 });
    }
    if (outcome.kind === "already_processed") {
      return NextResponse.json(
        { error: "Deposit request has already been reviewed" },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Deposit ${depositId} approved and $${outcome.creditUsd.toFixed(2)} credited`,
      data: outcome,
    });
  } catch (error) {
    console.error("PATCH /api/admin/deposits error:", error);
    return NextResponse.json({ error: "Failed to review deposit request" }, { status: 500 });
  }
}
