import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import crypto from "crypto";

function generateApiKey(): string {
  return crypto.randomBytes(16).toString("hex");
}

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "api:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    let apiKey = auth.user.apiKey;
    if (!apiKey) {
      apiKey = generateApiKey();
      await prisma.user.update({
        where: { id: auth.user.id },
        data: { apiKey },
      });
    }

    return NextResponse.json({
      success: true,
      apiKey,
      username: auth.user.username,
      balance: auth.user.balance,
    });
  } catch (error) {
    console.error("GET /api/auth/api-key error:", error);
    return NextResponse.json({ error: "Failed to get API key" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "api:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const newKey = generateApiKey();
    const updated = await prisma.user.update({
      where: { id: auth.user.id },
      data: { apiKey: newKey },
      select: { id: true, apiKey: true },
    });

    return NextResponse.json({
      success: true,
      apiKey: updated.apiKey,
      message: "تم إنشاء مفتاح API جديد بنجاح",
    });
  } catch (error) {
    console.error("POST /api/auth/api-key error:", error);
    return NextResponse.json({ error: "Failed to generate API key" }, { status: 500 });
  }
}
