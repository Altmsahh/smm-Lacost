import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import { adminUserUpdateSchema, sanitizeSearchInput } from "@/lib/validators";

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const { searchParams } = new URL(req.url);
    const query = sanitizeSearchInput(searchParams.get("q") || "").trim();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get("limit") || "100", 10) || 100));
    const skip = (page - 1) * limit;

    const where = query
      ? {
          OR: [
            { username: { contains: query, mode: "insensitive" as const } },
            { email: { contains: query, mode: "insensitive" as const } },
            { whatsapp: { contains: query, mode: "insensitive" as const } },
          ],
        }
      : undefined;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit,
        skip,
        select: {
          id: true,
          username: true,
          email: true,
          whatsapp: true,
          balance: true,
          role: true,
          status: true,
          createdAt: true,
          _count: {
            select: {
              orders: true,
              tickets: true,
            },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    const missingWhatsappUserIds = users
      .filter((u) => !u.whatsapp)
      .map((u) => u.id);

    const fallbackWhatsappByUserId = new Map<string, string>();
    if (missingWhatsappUserIds.length > 0) {
      const walletTxs = await prisma.transaction.findMany({
        where: {
          userId: { in: missingWhatsappUserIds },
          type: "deposit",
          description: { contains: "المحفظة:" },
        },
        orderBy: { createdAt: "desc" },
        select: {
          userId: true,
          description: true,
        },
      });

      for (const tx of walletTxs) {
        if (fallbackWhatsappByUserId.has(tx.userId)) continue;
        const match = tx.description.match(/المحفظة:\s*(01[0125][0-9]{8})/);
        if (match?.[1]) {
          fallbackWhatsappByUserId.set(tx.userId, match[1]);
        }
      }
    }

    const enrichedUsers = users.map((u) => ({
      ...u,
      whatsapp: u.whatsapp || fallbackWhatsappByUserId.get(u.id) || null,
    }));

    return NextResponse.json({
      success: true,
      data: enrichedUsers,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("GET /api/admin/users error:", error);
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const body = await req.json();
    const validation = adminUserUpdateSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Invalid user payload" },
        { status: 400 }
      );
    }

    const { userId, balance, addBalance, status, role, whatsapp } = validation.data;
    const normalizedWhatsapp =
      whatsapp === undefined
        ? undefined
        : whatsapp && whatsapp.trim()
          ? whatsapp.replace(/[\s()-]/g, "").trim()
          : null;

    if (userId === auth.user.id && role && role !== "admin") {
      return NextResponse.json(
        { error: "Cannot remove admin role from your current account" },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Lock the user row to serialize concurrent balance mutations (orders, refunds, admin edits)
      const lockedRows = await tx.$queryRaw<Array<{ balance: number }>>`
        SELECT balance FROM "User" WHERE id = ${userId} FOR UPDATE
      `;
      if (lockedRows.length === 0) {
        return null;
      }

      const currentBalance = Number(lockedRows[0].balance ?? 0);
      let balanceMutation: { increment: number } | number | undefined;
      let expectedDiff = 0;

      if (typeof balance === "number") {
        if (balance !== currentBalance) {
          balanceMutation = balance;
          expectedDiff = parseFloat((balance - currentBalance).toFixed(4));
        }
      } else if (typeof addBalance === "number" && addBalance !== 0) {
        if (addBalance > 0) {
          balanceMutation = { increment: addBalance };
          expectedDiff = parseFloat(addBalance.toFixed(4));
        } else {
          // Clamp deduction so balance never goes below 0
          const actualDelta = parseFloat(
            Math.max(-currentBalance, addBalance).toFixed(4)
          );
          if (actualDelta !== 0) {
            balanceMutation = { increment: actualDelta };
            expectedDiff = actualDelta;
          }
        }
      }

      const shouldRevokeSessions =
        status === "banned" || status === "suspended" || role === "user";

      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          ...(balanceMutation !== undefined ? { balance: balanceMutation } : {}),
          ...(status ? { status } : {}),
          ...(role ? { role } : {}),
          ...(shouldRevokeSessions ? { sessionVersion: { increment: 1 } } : {}),
          ...(normalizedWhatsapp !== undefined ? { whatsapp: normalizedWhatsapp } : {}),
        },
        select: {
          id: true,
          username: true,
          email: true,
          whatsapp: true,
          balance: true,
          role: true,
          status: true,
          createdAt: true,
        },
      });

      if (expectedDiff !== 0) {
        const balanceAfter = Number(updatedUser.balance);
        const balanceBefore = parseFloat((balanceAfter - expectedDiff).toFixed(4));
        await tx.transaction.create({
          data: {
            userId,
            type: expectedDiff >= 0 ? "bonus" : "purchase",
            amount: Math.abs(expectedDiff),
            balanceBefore,
            balanceAfter,
            description: `Admin balance adjustment (${expectedDiff >= 0 ? "+" : ""}$${expectedDiff.toFixed(2)})`,
          },
        });
      }

      return updatedUser;
    });

    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "User updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("PATCH /api/admin/users error:", error);
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}
