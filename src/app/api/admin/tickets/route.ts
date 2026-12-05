import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import { adminTicketReplySchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "admin:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const tickets = await prisma.ticket.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        user: { select: { id: true, username: true, email: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });

    return NextResponse.json({ success: true, data: tickets });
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
        include: {
          user: { select: { id: true, username: true, email: true } },
          messages: { orderBy: { createdAt: "asc" } },
        },
      });
    });

    return NextResponse.json({
      success: true,
      message: "Ticket updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("POST /api/admin/tickets error:", error);
    return NextResponse.json({ error: "Failed to update ticket" }, { status: 500 });
  }
}
