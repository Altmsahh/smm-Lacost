import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookies, getSessionFromRequest } from "@/lib/session";
import { verifySameOriginRequest } from "@/lib/csrf";
import prisma from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const csrfRejection = verifySameOriginRequest(req);
  if (csrfRejection) return csrfRejection;

  // Revoke all active sessions for this user by incrementing sessionVersion
  const session = getSessionFromRequest(req);
  if (session?.userId) {
    try {
      await prisma.user.update({
        where: { id: session.userId },
        data: { sessionVersion: { increment: 1 } },
      });
    } catch (err) {
      console.error("POST /api/auth/logout session revocation warning:", err);
    }
  }

  const response = NextResponse.json({
    success: true,
    message: "Logged out successfully",
  });
  clearSessionCookies(response);
  return response;
}
