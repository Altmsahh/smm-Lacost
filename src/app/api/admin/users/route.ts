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
            ],
          }
        : undefined,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        username: true,
        email: true,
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

    return NextResponse.json({ success: true, data: users });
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

    const { userId, balance, addBalance, status, role } = validation.data;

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
        },
        select: {
          id: true,
          username: true,
          email: true,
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
