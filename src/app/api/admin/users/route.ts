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

    const users = await prisma.user.findMany({
      where: query
        ? {
            OR: [
              { username: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
              { whatsapp: { contains: query, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: { createdAt: "desc" },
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
    });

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

    return NextResponse.json({ success: true, data: enrichedUsers });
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

    const existing = await prisma.user.findUnique({ where: { id: userId } });
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (userId === auth.user.id && role && role !== "admin") {
      return NextResponse.json(
        { error: "Cannot remove admin role from your current account" },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      let nextBalance = existing.balance;
      if (typeof balance === "number") {
        nextBalance = balance;
      } else if (typeof addBalance === "number" && addBalance !== 0) {
        nextBalance = Math.max(0, existing.balance + addBalance);
      }

      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          ...(nextBalance !== existing.balance ? { balance: nextBalance } : {}),
          ...(status ? { status } : {}),
          ...(role ? { role } : {}),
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

      if (nextBalance !== existing.balance) {
        const diff = parseFloat((nextBalance - existing.balance).toFixed(4));
        await tx.transaction.create({
          data: {
            userId,
            type: diff >= 0 ? "bonus" : "purchase",
            amount: Math.abs(diff),
            balanceBefore: existing.balance,
            balanceAfter: nextBalance,
            description: `Admin balance adjustment (${diff >= 0 ? "+" : ""}$${diff.toFixed(2)})`,
          },
        });
      }

      return updatedUser;
    });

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
