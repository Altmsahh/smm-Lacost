import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import { adminServiceUpdateSchema, sanitizeSearchInput } from "@/lib/validators";

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const { searchParams } = new URL(req.url);
    const query = sanitizeSearchInput(searchParams.get("q") || "").trim();

    const services = await prisma.service.findMany({
      where: query
        ? {
            OR: [
              ...(Number.isInteger(Number(query)) && Number(query) > 0
                ? [{ id: Number(query) }]
                : []),
              { name: { contains: query, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: { id: "asc" },
      include: {
        category: { select: { id: true, name: true } },
        provider: { select: { id: true, name: true } },
        _count: { select: { orders: true } },
      },
    });

    return NextResponse.json({ success: true, data: services });
  } catch (error) {
    console.error("GET /api/admin/services error:", error);
    return NextResponse.json({ error: "Failed to fetch services" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const body = await req.json();
    const validation = adminServiceUpdateSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Invalid service payload" },
        { status: 400 }
      );
    }

    const { serviceId, isActive, rate, minQuantity, maxQuantity, name } = validation.data;

    const updated = await prisma.service.update({
      where: { id: serviceId },
      data: {
        ...(isActive !== undefined ? { isActive } : {}),
        ...(rate !== undefined ? { rate } : {}),
        ...(minQuantity !== undefined ? { minQuantity } : {}),
        ...(maxQuantity !== undefined ? { maxQuantity } : {}),
        ...(name !== undefined ? { name } : {}),
      },
      include: {
        category: { select: { id: true, name: true } },
        provider: { select: { id: true, name: true } },
        _count: { select: { orders: true } },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Service updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("PATCH /api/admin/services error:", error);
    return NextResponse.json({ error: "Failed to update service" }, { status: 500 });
  }
}
