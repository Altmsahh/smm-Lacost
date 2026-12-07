import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import { userTicketCreateSchema, userTicketReplySchema } from "@/lib/validators";

const USER_TICKET_INCLUDE = {
  messages: {
    orderBy: { createdAt: "asc" as const },
    select: {
      id: true,
      body: true,
      isStaff: true,
      createdAt: true,
    },
  },
};

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "dashboard:access");
    if (!auth.authorized) {
      return auth.response;
    }

    const tickets = await prisma.ticket.findMany({
      where: { userId: auth.user.id },
      orderBy: { updatedAt: "desc" },
      include: USER_TICKET_INCLUDE,
    });

    return NextResponse.json({ success: true, data: tickets });
  } catch (error) {
    console.error("GET /api/tickets error:", error);
    return NextResponse.json(
      { error: "تعذر جلب التذاكر من الخادم" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "dashboard:access");
    if (!auth.authorized) {
      return auth.response;
    }

    const body = await req.json();

    if (body?.action === "reply") {
      const parsed = userTicketReplySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "بيانات الرد غير صالحة" },
          { status: 400 }
        );
      }

      const { ticketId, body: replyBody } = parsed.data;

      const existing = await prisma.ticket.findFirst({
        where: { id: ticketId, userId: auth.user.id },
      });

      if (!existing) {
        return NextResponse.json(
          { error: "التذكرة غير موجودة" },
          { status: 404 }
        );
      }

      if (existing.status === "closed") {
        return NextResponse.json(
          { error: "هذه التذكرة مغلقة ولا يمكن إضافة ردود جديدة" },
          { status: 400 }
        );
      }

      const updated = await prisma.$transaction(async (tx) => {
        await tx.ticketMessage.create({
          data: {
            ticketId: existing.id,
            body: replyBody,
            isStaff: false,
          },
        });

        return tx.ticket.update({
          where: { id: existing.id },
          data: { status: "open" },
          include: USER_TICKET_INCLUDE,
        });
      });

      return NextResponse.json({
        success: true,
        message: "تم إرسال ردك بنجاح وسيتم مراجعته من الإدارة",
        data: updated,
      });
    }

    const parsedCreate = userTicketCreateSchema.safeParse({
      ...body,
      action: "create",
    });

    if (!parsedCreate.success) {
      return NextResponse.json(
        { error: parsedCreate.error.issues[0]?.message || "يرجى إدخال بيانات التذكرة بشكل صحيح" },
        { status: 400 }
      );
    }

    const { subject, body: messageBody } = parsedCreate.data;

    const created = await prisma.$transaction(async (tx) => {
      return tx.ticket.create({
        data: {
          userId: auth.user.id,
          subject,
          status: "open",
          messages: {
            create: {
              body: messageBody,
              isStaff: false,
            },
          },
        },
        include: USER_TICKET_INCLUDE,
      });
    });

    return NextResponse.json({
      success: true,
      message: `تم فتح التذكرة #${created.id} وإرسالها إلى الدعم الفني بنجاح`,
      data: created,
    });
  } catch (error) {
    console.error("POST /api/tickets error:", error);
    return NextResponse.json(
      { error: "حدث خطأ أثناء إرسال التذكرة" },
      { status: 500 }
    );
  }
}
