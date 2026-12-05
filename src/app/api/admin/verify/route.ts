import { NextResponse } from "next/server";
import { authorizeCookieRequest } from "@/lib/server-session";

export async function GET(req: Request) {
  const auth = await authorizeCookieRequest(req, "admin:manage");
  if (!auth.authorized) {
    return auth.response;
  }

  return NextResponse.json({
    success: true,
    isAdmin: true,
    admin: {
      id: auth.user.id,
      username: auth.user.username,
      email: auth.user.email,
    },
  });
}
