import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import { providerSchema, REGEX } from "@/lib/validators";
import { assertSafeProviderUrl, SSRFProtectionError } from "@/lib/ssrf-guard";
import {
  encryptProviderApiKey,
  isMaskedApiKey,
  maskApiKey,
} from "@/lib/secret-crypto";

// GET all providers
export async function GET(request: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(request, "providers:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const providers = await prisma.provider.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { services: true },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: providers.map((p) => ({
        ...p,
        apiKey: maskApiKey(p.apiKey),
        servicesCount: p._count.services,
      })),
    });
  } catch (error) {
    console.error("GET /api/providers error:", error);
    return NextResponse.json({ error: "Failed to fetch providers" }, { status: 500 });
  }
}

// POST create or update provider
export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(request, "providers:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const body = await request.json();
    const validation = providerSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error:
            validation.error.issues[0]?.message ||
            "يرجى تعبئة كافة الحقول المطلوبة بشكل صحيح",
        },
        { status: 400 }
      );
    }

    const { id, name, url, apiKey, username } = validation.data;
    const safeUrl = await assertSafeProviderUrl(url);

    let provider;
    if (id) {
      const existing = await prisma.provider.findUnique({
        where: { id: Number(id) },
        select: { apiKey: true },
      });
      if (!existing) {
        return NextResponse.json({ error: "المزود غير موجود" }, { status: 404 });
      }

      const nextApiKey = isMaskedApiKey(apiKey)
        ? encryptProviderApiKey(existing.apiKey)
        : encryptProviderApiKey(apiKey);

      provider = await prisma.provider.update({
        where: { id: Number(id) },
        data: {
          name,
          url: safeUrl,
          apiKey: nextApiKey,
          username: username || null,
        },
      });
    } else {
      provider = await prisma.provider.create({
        data: {
          name,
          url: safeUrl,
          apiKey: encryptProviderApiKey(apiKey),
          username: username || null,
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: id ? "تم تحديث المزود بنجاح" : "تمت إضافة المزود بنجاح",
      data: {
        ...provider,
        apiKey: maskApiKey(provider.apiKey),
      },
    });
  } catch (error) {
    if (error instanceof SSRFProtectionError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("POST /api/providers error:", error);
    return NextResponse.json({ error: "فشل في حفظ المزود" }, { status: 500 });
  }
}

// DELETE provider
export async function DELETE(request: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(request, "providers:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();

    if (!id || !REGEX.POSITIVE_INT.test(id)) {
      return NextResponse.json({ error: "Invalid provider id" }, { status: 400 });
    }

    await prisma.provider.delete({
      where: { id: Number(id) },
    });

    return NextResponse.json({
      success: true,
      message: "تم حذف المزود بنجاح",
    });
  } catch (error) {
    console.error("DELETE /api/providers error:", error);
    return NextResponse.json({ error: "فشل في حذف المزود" }, { status: 500 });
  }
}

