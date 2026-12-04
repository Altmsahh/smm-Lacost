import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { getSessionFromCookies } from "@/lib/server-session";

// Helper to retry database queries if Neon serverless DB is waking up
async function findUserWithRetry(userId: string, retries = 2): Promise<any> {
  try {
    return await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        balance: true,
        status: true,
        createdAt: true,
      },
    });
  } catch (err) {
    if (retries > 0) {
      await new Promise((r) => setTimeout(r, 1000));
      return findUserWithRetry(userId, retries - 1);
    }
    throw err;
  }
}

export async function GET(req: Request) {
  try {
    const session = getSessionFromRequest(req) || (await getSessionFromCookies());

    if (!session || !session.userId) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const user = await findUserWithRetry(session.userId);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: user,
      user,
    });
  } catch (error) {
    console.error("Fetch me error:", error);
    return NextResponse.json(
      { success: false, message: "Server error" },
      { status: 500 }
    );
  }
}
