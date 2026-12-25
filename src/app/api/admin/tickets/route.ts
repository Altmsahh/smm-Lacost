import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import {
  adminTicketBulkSchema,
  adminTicketCreateSchema,
  adminTicketReplySchema,
  sanitizeSearchInput,
} from "@/lib/validators";

type TicketSearchBy = "all" | "ticket_id" | "user" | "message";

function buildTicketSearchWhere(
  rawQuery: string,
  searchBy: TicketSearchBy
): Prisma.TicketWhereInput {
  const query = rawQuery.trim();
  if (!query) return {};

  const stripped = query.replace(/^#/, "");
  const numericId = /^[1-9]\d{0,8}$/.test(stripped) ? Number(stripped) : null;

  switch (searchBy) {
    case "ticket_id":
      return numericId ? { id: numericId } : { id: -1 };
    case "user":
      return {
        OR: [
          { user: { username: { contains: query, mode: "insensitive" } } },
          { user: { email: { contains: query, mode: "insensitive" } } },
        ],
      };
    case "message":
      return {
        OR: [
          { subject: { contains: query, mode: "insensitive" } },
          { messages: { some: { body: { contains: query, mode: "insensitive" } } } },
        ],
      };
    case "all":
    default:
      return {
        OR: [
          ...(numericId ? [{ id: numericId }] : []),
          { user: { username: { contains: query, mode: "insensitive" } } },
          { user: { email: { contains: query, mode: "insensitive" } } },
          { subject: { contains: query, mode: "insensitive" } },
          { messages: { some: { body: { contains: query, mode: "insensitive" } } } },
        ],
      };
  }
}

const TICKET_INCLUDE = {
  user: { select: { id: true, username: true, email: true } },
  messages: { orderBy: { createdAt: "asc" as const } },
} satisfies Prisma.TicketInclude;

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const { searchParams } = new URL(req.url);
    const query = sanitizeSearchInput(searchParams.get("q") || "").trim();
    const searchBy = (searchParams.get("searchBy")?.trim() || "all") as TicketSearchBy;
    const statusFilter = searchParams.get("status")?.trim() || "all";

    const searchWhere = buildTicketSearchWhere(query, searchBy);
    const where: Prisma.TicketWhereInput =
      statusFilter !== "all" && ["open", "answered", "closed"].includes(statusFilter)
        ? {
            AND: [
              ...(Object.keys(searchWhere).length > 0 ? [searchWhere] : []),
              { status: statusFilter as "open" | "answered" | "closed" },
            ],
          }
        : searchWhere;

    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get("limit") || "100", 10) || 100));
    const skip = (page - 1) * limit;

    const [tickets, total, users] = await Promise.all([
      prisma.ticket.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        include: TICKET_INCLUDE,
        take: limit,
        skip,
      }),
      prisma.ticket.count({ where }),
      prisma.user.findMany({
        orderBy: { username: "asc" },
        take: 200,
        select: { id: true, username: true, email: true },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: tickets,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      meta: { users },
    });
  } catch (error) {
    console.error("GET /api/admin/tickets error:", error);
    return NextResponse.json({ error: "Failed to fetch tickets" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const body = await req.json();

    if (body?.action === "bulk_status") {
      const bulkParsed = adminTicketBulkSchema.safeParse(body);
      if (!bulkParsed.success) {
        return NextResponse.json(
          { error: bulkParsed.error.issues[0]?.message || "Invalid bulk update payload" },
          { status: 400 }
        );
      }

      const result = await prisma.ticket.updateMany({
        where: { id: { in: bulkParsed.data.ticketIds } },
        data: { status: bulkParsed.data.status },
      });

      return NextResponse.json({
        success: true,
        message: `${result.count} ticket(s) marked as ${bulkParsed.data.status}`,
        count: result.count,
      });
    }

    if (body?.action === "create") {
      const parsed = adminTicketCreateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid ticket payload" },
          { status: 400 }
        );
      }

      const { userId, subject, body: messageBody, status, isStaff } = parsed.data;
      const targetUser = await prisma.user.findUnique({ where: { id: userId } });
      if (!targetUser) {
        return NextResponse.json({ error: "Selected customer not found" }, { status: 404 });
      }

      const created = await prisma.$transaction(async (tx) => {
        return tx.ticket.create({
          data: {
            userId,
            subject,
            status,
            messages: {
              create: {
                body: messageBody,
                isStaff,
              },
            },
          },
          include: TICKET_INCLUDE,
        });
      });

      return NextResponse.json({
        success: true,
        message: `Ticket ${created.id} created for ${targetUser.username}`,
        data: created,
      });
    }

    const validation = adminTicketReplySchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Invalid ticket payload" },
        { status: 400 }
      );
    }

    const { ticketId, body: replyBody, status } = validation.data;

    const updated = await prisma.$transaction(async (tx) => {
      if (replyBody) {
        await tx.ticketMessage.create({
          data: {
            ticketId,
            body: replyBody,
            isStaff: true,
          },
        });
      }

      return tx.ticket.update({
        where: { id: ticketId },
        data: { status: status || (replyBody ? "answered" : undefined) },
        include: TICKET_INCLUDE,
      });
    });

    return NextResponse.json({
      success: true,
      message: "Ticket updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("POST /api/admin/tickets error:", error);
    return NextResponse.json({ error: "Failed to process ticket" }, { status: 500 });
  }
}
