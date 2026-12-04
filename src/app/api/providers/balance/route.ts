import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SMMProviderClient } from "@/lib/provider-api";
import { getSessionFromRequest } from "@/lib/session";
import { REGEX } from "@/lib/validators";

function getUserIdFromRequest(request: NextRequest): string | null {
  return getSessionFromRequest(request)?.userId || null;
}

export async function POST(request: NextRequest) {
  try {
    const userId = getUserIdFromRequest(request);
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { providerId, url, apiKey, username } = body;

    if (providerId !== undefined && providerId !== null && !REGEX.POSITIVE_INT.test(String(providerId).trim())) {
      return NextResponse.json({ error: "معرف المزود غير صالح" }, { status: 400 });
    }

    let targetUrl = typeof url === "string" ? url.trim() : url;
    let targetApiKey = typeof apiKey === "string" ? apiKey.trim() : apiKey;
    let targetUsername = typeof username === "string" ? username.trim() : username;

    if (providerId) {
      const provider = await prisma.provider.findUnique({
        where: { id: Number(providerId) },
      });
      if (!provider) {
        return NextResponse.json({ error: "المزود غير موجود" }, { status: 404 });
      }
      targetUrl = provider.url;
      targetApiKey = provider.apiKey;
      targetUsername = provider.username;
    }

    if (!targetUrl || !targetApiKey || !REGEX.HTTP_URL.test(targetUrl) || !REGEX.API_KEY.test(targetApiKey)) {
      return NextResponse.json(
        { error: "يرجى إدخال رابط مزود صحيح ومفتاح API صالح" },
        { status: 400 }
      );
    }

    const client = new SMMProviderClient(targetUrl, targetApiKey, targetUsername);
    const balanceInfo = await client.getBalance();

    // If providerId provided, save updated balance to DB
    if (providerId) {
      await prisma.provider.update({
        where: { id: Number(providerId) },
        data: {
          balance: balanceInfo.balance,
          currency: balanceInfo.currency,
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: "تم الاتصال بنجاح وجلب رصيد الحساب",
      data: balanceInfo,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "فشل الاتصال بسيرفر المزود";
    return NextResponse.json(
      { error: `فشل الاتصال بالمزود: ${msg}` },
      { status: 500 }
    );
  }
}

