import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import {
  adminCategoryCreateSchema,
  adminServiceBulkSchema,
  adminServiceCreateSchema,
  adminServiceDuplicateSchema,
  adminServiceUpdateSchema,
  sanitizeSearchInput,
} from "@/lib/validators";

type ServiceSearchBy =
  | "all"
  | "service_name"
  | "service_id"
  | "external_id"
  | "category_name";

function slugifyCategory(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `cat-${Date.now()}`;
}

function buildServiceSearchWhere(
  rawQuery: string,
  searchBy: ServiceSearchBy
): Prisma.ServiceWhereInput {
  const query = rawQuery.trim();
  if (!query) return {};

  const stripped = query.replace(/^#/, "");
  const numericId = /^[1-9]\d{0,8}$/.test(stripped) ? Number(stripped) : null;

  switch (searchBy) {
    case "service_name":
      return { name: { contains: query, mode: "insensitive" } };
    case "service_id":
      return numericId ? { id: numericId } : { id: -1 };
    case "external_id":
      return numericId ? { providerServiceId: numericId } : { id: -1 };
    case "category_name":
      return { category: { name: { contains: query, mode: "insensitive" } } };
    case "all":
    default:
      return {
        OR: [
          ...(numericId
            ? [{ id: numericId }, { providerServiceId: numericId }]
            : []),
          { name: { contains: query, mode: "insensitive" } },
          { category: { name: { contains: query, mode: "insensitive" } } },
        ],
      };
  }
}

const ADMIN_SERVICE_INCLUDE = {
  category: { select: { id: true, name: true } },
  provider: { select: { id: true, name: true } },
  _count: { select: { orders: true } },
} satisfies Prisma.ServiceInclude;

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const { searchParams } = new URL(req.url);
    const query = sanitizeSearchInput(searchParams.get("q") || "").trim();
    const searchBy = (searchParams.get("searchBy")?.trim() || "all") as ServiceSearchBy;
    const categoryId = searchParams.get("categoryId")?.trim() || "all";
    const typeFilter = searchParams.get("type")?.trim() || "all";
    const providerId = searchParams.get("providerId")?.trim() || "all";
    const rateFilter = searchParams.get("rateFilter")?.trim() || "all";
    const status = searchParams.get("status")?.trim() || "all";

    const searchWhere = buildServiceSearchWhere(query, searchBy);
    const andConditions: Prisma.ServiceWhereInput[] = [];
    if (Object.keys(searchWhere).length > 0) {
      andConditions.push(searchWhere);
    }

    if (/^[1-9]\d{0,8}$/.test(categoryId)) {
      andConditions.push({ categoryId: Number(categoryId) });
    }

    if (typeFilter !== "all" && /^[a-zA-Z0-9_\s-]{1,40}$/.test(typeFilter)) {
      if (typeFilter === "custom_comments") {
        andConditions.push({
          OR: [
            { type: { equals: "custom_comments", mode: "insensitive" } },
            { type: { equals: "Custom Comments", mode: "insensitive" } },
          ],
        });
      } else if (typeFilter === "custom_comments_package") {
        andConditions.push({
          OR: [
            { type: { equals: "custom_comments_package", mode: "insensitive" } },
            { type: { equals: "Custom Comments Package", mode: "insensitive" } },
          ],
        });
      } else if (typeFilter === "poll") {
        andConditions.push({
          OR: [
            { type: { equals: "poll", mode: "insensitive" } },
            { type: { equals: "polls", mode: "insensitive" } },
          ],
        });
      } else {
        andConditions.push({ type: { equals: typeFilter, mode: "insensitive" } });
      }
    }

    if (providerId === "local") {
      andConditions.push({ providerId: null });
    } else if (/^[1-9]\d{0,8}$/.test(providerId)) {
      andConditions.push({ providerId: Number(providerId) });
    }

    if (status === "active") {
      andConditions.push({ isActive: true, isHidden: false });
    } else if (status === "hidden") {
      andConditions.push({ isHidden: true });
    } else if (status === "disabled") {
      andConditions.push({ isActive: false });
    }

    let orderBy: Prisma.ServiceOrderByWithRelationInput = { id: "asc" };
    switch (rateFilter) {
      case "rate_asc":
        orderBy = { rate: "asc" };
        break;
      case "rate_desc":
        orderBy = { rate: "desc" };
        break;
      case "lt_1":
        andConditions.push({ rate: { lt: 1 } });
        break;
      case "1_5":
        andConditions.push({ rate: { gte: 1, lte: 5 } });
        break;
      case "gt_5":
        andConditions.push({ rate: { gt: 5 } });
        break;
    }

    const where: Prisma.ServiceWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get("limit") || "200", 10) || 200));
    const skip = (page - 1) * limit;

    const [services, total, categories, providers, rawTypes] = await Promise.all([
      prisma.service.findMany({
        where,
        orderBy,
        include: ADMIN_SERVICE_INCLUDE,
        take: limit,
        skip,
      }),
      prisma.service.count({ where }),
      prisma.serviceCategory.findMany({
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        select: { id: true, name: true, slug: true, sortOrder: true },
      }),
      prisma.provider.findMany({
        orderBy: { id: "asc" },
        select: { id: true, name: true, url: true },
      }),
      prisma.service.findMany({
        select: { type: true },
        distinct: ["type"],
      }),
    ]);

    const types = Array.from(
      new Set([
        "default",
        "package",
        "custom_comments",
        "custom_comments_package",
        "poll",
        ...rawTypes.map((item) => item.type).filter(Boolean),
      ])
    );

    return NextResponse.json({
      success: true,
      data: services,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      meta: { categories, providers, types },
    });
  } catch (error) {
    console.error("GET /api/admin/services error:", error);
    return NextResponse.json({ error: "Failed to fetch services" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const body = await req.json();

    if (body?.action === "create_category") {
      const parsed = adminCategoryCreateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid category payload" },
          { status: 400 }
        );
      }

      const duplicateName = await prisma.serviceCategory.findFirst({
        where: { name: { equals: parsed.data.name, mode: "insensitive" } },
      });
      if (duplicateName) {
        return NextResponse.json(
          { error: "A category with this name already exists" },
          { status: 400 }
        );
      }

      let slug = slugifyCategory(parsed.data.name);
      const existingSlug = await prisma.serviceCategory.findUnique({ where: { slug } });
      if (existingSlug) {
        slug = `${slug}-${Date.now().toString().slice(-4)}`;
      }

      const createdCategory = await prisma.serviceCategory.create({
        data: {
          name: parsed.data.name,
          slug,
          sortOrder: parsed.data.sortOrder ?? 0,
        },
        select: { id: true, name: true, slug: true, sortOrder: true },
      });

      return NextResponse.json({
        success: true,
        message: `Category "${createdCategory.name}" created successfully`,
        data: createdCategory,
      });
    }

    if (body?.action === "duplicate_service") {
      const dupParsed = adminServiceDuplicateSchema.safeParse(body);
      if (!dupParsed.success) {
        return NextResponse.json(
          { error: dupParsed.error.issues[0]?.message || "Invalid duplicate payload" },
          { status: 400 }
        );
      }

      const source = await prisma.service.findUnique({
        where: { id: dupParsed.data.serviceId },
      });
      if (!source) {
        return NextResponse.json({ error: "Service not found" }, { status: 404 });
      }

      const baseName = `${source.name}`.trim();
      const suffix = " (Copy)";
      const duplicateName =
        baseName.length + suffix.length > 200
          ? `${baseName.slice(0, 200 - suffix.length)}${suffix}`
          : `${baseName}${suffix}`;

      const duplicated = await prisma.service.create({
        data: {
          name: duplicateName,
          categoryId: source.categoryId,
          providerId: source.providerId,
          providerServiceId: source.providerServiceId,
          originalRate: source.originalRate,
          description: source.description,
          rate: source.rate,
          minQuantity: source.minQuantity,
          maxQuantity: source.maxQuantity,
          type: source.type,
          isActive: source.isActive,
          isHidden: source.isHidden,
        },
        include: ADMIN_SERVICE_INCLUDE,
      });

      return NextResponse.json({
        success: true,
        message: `Service ${source.id} duplicated as ${duplicated.id}`,
        data: duplicated,
      });
    }

    const parsedService = adminServiceCreateSchema.safeParse({
      ...body,
      action: "create_service",
    });
    if (!parsedService.success) {
      return NextResponse.json(
        { error: parsedService.error.issues[0]?.message || "Invalid service payload" },
        { status: 400 }
      );
    }

    const {
      name,
      categoryId,
      type,
      rate,
      minQuantity,
      maxQuantity,
      description,
      providerId,
      providerServiceId,
      isActive,
    } = parsedService.data;

    const category = await prisma.serviceCategory.findUnique({ where: { id: categoryId } });
    if (!category) {
      return NextResponse.json({ error: "Selected category was not found" }, { status: 404 });
    }

    if (providerId) {
      const provider = await prisma.provider.findUnique({ where: { id: providerId } });
      if (!provider) {
        return NextResponse.json({ error: "Selected provider was not found" }, { status: 404 });
      }
    }

    const createdService = await prisma.service.create({
      data: {
        name,
        categoryId,
        type,
        rate,
        minQuantity,
        maxQuantity,
        description: description || null,
        providerId: providerId ?? null,
        providerServiceId: providerServiceId ?? null,
        isActive: isActive ?? true,
      },
      include: ADMIN_SERVICE_INCLUDE,
    });

    return NextResponse.json({
      success: true,
      message: `${type === "subscriptions" ? "Subscription" : "Service"} ${createdService.id} created successfully`,
      data: createdService,
    });
  } catch (error) {
    console.error("POST /api/admin/services error:", error);
    return NextResponse.json({ error: "Failed to create item" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const body = await req.json();

    if (Array.isArray(body?.serviceIds)) {
      const bulkParsed = adminServiceBulkSchema.safeParse(body);
      if (
        !bulkParsed.success ||
        (bulkParsed.data.isActive === undefined && bulkParsed.data.isHidden === undefined)
      ) {
        return NextResponse.json(
          {
            error: !bulkParsed.success
              ? bulkParsed.error.issues[0]?.message || "Invalid bulk update payload"
              : "No status change provided",
          },
          { status: 400 }
        );
      }

      const bulkData: Prisma.ServiceUpdateManyMutationInput = {
        ...(bulkParsed.data.isActive !== undefined
          ? { isActive: bulkParsed.data.isActive }
          : {}),
        ...(bulkParsed.data.isHidden !== undefined
          ? { isHidden: bulkParsed.data.isHidden }
          : {}),
      };

      const result = await prisma.service.updateMany({
        where: { id: { in: bulkParsed.data.serviceIds } },
        data: bulkData,
      });

      const statusLabel =
        bulkParsed.data.isHidden !== undefined
          ? bulkParsed.data.isHidden
            ? "hidden"
            : "shown"
          : bulkParsed.data.isActive
            ? "activated"
            : "disabled";

      return NextResponse.json({
        success: true,
        message: `${result.count} service(s) ${statusLabel}`,
        count: result.count,
      });
    }

    const validation = adminServiceUpdateSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Invalid service payload" },
        { status: 400 }
      );
    }

    const {
      serviceId,
      isActive,
      isHidden,
      rate,
      minQuantity,
      maxQuantity,
      name,
      description,
      categoryId,
      providerId,
      providerServiceId,
      type,
    } = validation.data;

    const existing = await prisma.service.findUnique({ where: { id: serviceId } });
    if (!existing) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 });
    }

    const nextMin = minQuantity ?? existing.minQuantity;
    const nextMax = maxQuantity ?? existing.maxQuantity;
    if (nextMin > nextMax) {
      return NextResponse.json(
        { error: "Min quantity cannot exceed max quantity" },
        { status: 400 }
      );
    }

    if (categoryId !== undefined) {
      const cat = await prisma.serviceCategory.findUnique({ where: { id: categoryId } });
      if (!cat) {
        return NextResponse.json({ error: "Selected category was not found" }, { status: 404 });
      }
    }

    if (providerId !== undefined && providerId !== null) {
      const prov = await prisma.provider.findUnique({ where: { id: providerId } });
      if (!prov) {
        return NextResponse.json({ error: "Selected provider was not found" }, { status: 404 });
      }
    }

    const normalizedDescription =
      description === undefined ? undefined : description && description.trim() ? description.trim() : null;

    const updated = await prisma.service.update({
      where: { id: serviceId },
      data: {
        ...(isActive !== undefined ? { isActive } : {}),
        ...(isHidden !== undefined ? { isHidden } : {}),
        ...(rate !== undefined ? { rate } : {}),
        ...(minQuantity !== undefined ? { minQuantity } : {}),
        ...(maxQuantity !== undefined ? { maxQuantity } : {}),
        ...(name !== undefined ? { name } : {}),
        ...(normalizedDescription !== undefined ? { description: normalizedDescription } : {}),
        ...(categoryId !== undefined ? { categoryId } : {}),
        ...(providerId !== undefined ? { providerId } : {}),
        ...(providerServiceId !== undefined ? { providerServiceId } : {}),
        ...(type !== undefined ? { type } : {}),
      },
      include: ADMIN_SERVICE_INCLUDE,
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
