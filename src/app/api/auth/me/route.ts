import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { verifyToken } from "@/lib/jwt";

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
        role: true,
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
    let token: string | undefined;

    // Check header
    const authHeader = req.headers.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.substring(7);
    }

    // Check cookie if header not present
    if (!token) {
      const cookieStore = await cookies();
      token = cookieStore.get("auth_token")?.value || cookieStore.get("token")?.value;
    }

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const payload = verifyToken(token);
    if (!payload || !payload.userId) {
      return NextResponse.json(
        { success: false, message: "Invalid or expired token" },
        { status: 401 }
      );
    }

    let user = null;
    try {
      user = await findUserWithRetry(payload.userId);
    } catch (dbError) {
      console.warn("Neon DB query warning in /api/auth/me, falling back to payload:", dbError);
      // Fallback from verified JWT token payload if DB is temporarily unreachable
      user = {
        id: payload.userId,
        username: payload.username || (payload.email ? payload.email.split("@")[0] : "User"),
        email: payload.email || "",
        balance: 0,
        role: payload.role || "user",
        status: "active",
        createdAt: new Date().toISOString(),
      };
    }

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


