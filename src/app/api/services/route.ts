import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const categories = await prisma.serviceCategory.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        sortOrder: true,
        services: {
          where: { isActive: true, isHidden: false },
          orderBy: { id: "asc" },
          select: {
            id: true,
            categoryId: true,
            name: true,
            description: true,
            rate: true,
            minQuantity: true,
            maxQuantity: true,
            type: true,
            isActive: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: categories,
    });
  } catch (error) {
    console.error("GET /api/services error:", error);
    return NextResponse.json({ error: "Failed to fetch services" }, { status: 500 });
  }
}

