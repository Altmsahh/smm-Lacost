import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { providerSchema, REGEX } from "@/lib/validators";

function getUserIdFromRequest(request: NextRequest): string | null {
  return getSessionFromRequest(request)?.userId || null;
}

// GET all providers
export async function GET(request: NextRequest) {
  try {
    const userId = getUserIdFromRequest(request);
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    const userId = getUserIdFromRequest(request);
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

    let provider;
    if (id) {
      provider = await prisma.provider.update({
        where: { id: Number(id) },
        data: {
          name,
          url,
          apiKey,
          username: username || null,
        },
      });
    } else {
      provider = await prisma.provider.create({
        data: {
          name,
          url,
          apiKey,
          username: username || null,
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: id ? "تم تحديث المزود بنجاح" : "تمت إضافة المزود بنجاح",
      data: provider,
    });
  } catch (error) {
    console.error("POST /api/providers error:", error);
    return NextResponse.json({ error: "فشل في حفظ المزود" }, { status: 500 });
  }
}

// DELETE provider
export async function DELETE(request: NextRequest) {
  try {
    const userId = getUserIdFromRequest(request);
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

