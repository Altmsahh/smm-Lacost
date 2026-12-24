import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import {
  generateUserApiKey,
  hashUserApiKey,
  isHashedUserApiKey,
  maskApiKey,
} from "@/lib/secret-crypto";

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "api:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const storedKey = auth.user.apiKey;
    if (!storedKey) {
      const rawKey = generateUserApiKey();
      await prisma.user.update({
        where: { id: auth.user.id },
        data: { apiKey: hashUserApiKey(rawKey) },
      });

      return NextResponse.json({
        success: true,
        apiKey: rawKey,
        apiKeyHidden: false,
        username: auth.user.username,
        balance: auth.user.balance,
      });
    }

    const isHashed = isHashedUserApiKey(storedKey);
    return NextResponse.json({
      success: true,
      apiKey: isHashed ? maskApiKey(storedKey) : storedKey,
      apiKeyHidden: isHashed,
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

    const rawKey = generateUserApiKey();
    await prisma.user.update({
      where: { id: auth.user.id },
      data: { apiKey: hashUserApiKey(rawKey) },
      select: { id: true },
    });

    return NextResponse.json({
      success: true,
      apiKey: rawKey,
      apiKeyHidden: false,
      message: "تم إنشاء مفتاح API جديد بنجاح (احفظه الآن لأنه لن يُعرض بالكامل مرة أخرى)",
    });
  } catch (error) {
    console.error("POST /api/auth/api-key error:", error);
    return NextResponse.json({ error: "Failed to generate API key" }, { status: 500 });
  }
}
