import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SMMProviderClient } from "@/lib/provider-api";
import { authorizeCookieRequest } from "@/lib/server-session";
import { httpsProviderUrlSchema, REGEX } from "@/lib/validators";
import { SSRFProtectionError } from "@/lib/ssrf-guard";
import { decryptProviderApiKey } from "@/lib/secret-crypto";

export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(request, "providers:manage");
    if (!auth.authorized) {
      return auth.response;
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
      targetApiKey = decryptProviderApiKey(provider.apiKey);
      targetUsername = provider.username;
    }

    if (!targetUrl || !targetApiKey || !REGEX.API_KEY.test(targetApiKey)) {
      return NextResponse.json(
        { error: "يرجى إدخال رابط مزود صحيح ومفتاح API صالح" },
        { status: 400 }
      );
    }

    const urlCheck = httpsProviderUrlSchema.safeParse(targetUrl);
    if (!urlCheck.success) {
      return NextResponse.json(
        { error: urlCheck.error.issues[0]?.message || "رابط المزود غير صالح" },
        { status: 400 }
      );
    }

    const client = new SMMProviderClient(urlCheck.data, targetApiKey, targetUsername);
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
    if (error instanceof SSRFProtectionError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("POST /api/providers/balance error:", error);
    return NextResponse.json(
      { error: "فشل الاتصال بسيرفر المزود" },
      { status: 500 }
    );
  }
}

