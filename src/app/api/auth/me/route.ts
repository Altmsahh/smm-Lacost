import { NextResponse } from "next/server";
import { authorizeCookieRequest } from "@/lib/server-session";

export async function GET(req: Request) {
  try {
    const auth = await authorizeCookieRequest(req, "dashboard:access");
    if (!auth.authorized) {
      return auth.response;
    }

    const { id, username, email, balance, status, createdAt } = auth.user;
    const safeUser = { id, username, email, balance, status, createdAt };

    return NextResponse.json({
      success: true,
      data: safeUser,
      user: safeUser,
    });
  } catch (error) {
    console.error("Fetch me error:", error);
    return NextResponse.json(
      { success: false, message: "Server error" },
      { status: 500 }
    );
  }
}
