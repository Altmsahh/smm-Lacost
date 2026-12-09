import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookies } from "@/lib/session";
import { verifySameOriginRequest } from "@/lib/csrf";

export async function POST(req: NextRequest) {
  const csrfRejection = verifySameOriginRequest(req);
  if (csrfRejection) return csrfRejection;

  const response = NextResponse.json({
    success: true,
    message: "Logged out successfully",
  });
  clearSessionCookies(response);
  return response;
}
