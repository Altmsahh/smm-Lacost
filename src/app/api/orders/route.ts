import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import { SMMProviderClient } from "@/lib/provider-api";
import { orderSchema } from "@/lib/validators";
import { getClientIp } from "@/lib/request-ip";
import { syncOrdersFromProviders } from "@/lib/order-sync";
import { createOrderWithAtomicBalance } from "@/lib/order-create";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "orders:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const { searchParams } = new URL(req.url);
    const forceRefresh = searchParams.get("refresh") === "1";

    if (forceRefresh) {
      const refreshLimit = await checkRateLimit(`orders:refresh:user:${auth.user.id}`, {
        limit: 1,
        windowMs: 15 * 1000,
      });
      if (!refreshLimit.allowed) {
        return rateLimitExceededResponse(
          refreshLimit.retryAfterSeconds,
          "يرجى الانتظار بضع ثوانٍ قبل إعادة تحديث حالة الطلبات"
        );
      }
    }

    await syncOrdersFromProviders({
      userId: auth.user.id,
      force: forceRefresh,
      limit: 20,
    }).catch((err) => {
      console.error("Order sync warning:", err);
    });

    const orders = await prisma.order.findMany({
      where: { userId: auth.user.id },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: orders });
  } catch (error: unknown) {
    console.error("GET /api/orders error:", error);
    return NextResponse.json({ error: "تعذر جلب الطلبات، يرجى المحاولة لاحقاً" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "orders:manage");
    if (!auth.authorized) {
      return auth.response;
    }

    const user = auth.user;

    const body = await req.json();
    const validation = orderSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error:
            validation.error.issues[0]?.message ||
            "يرجى ملء جميع بيانات الطلب بشكل صحيح (الخدمة، الرابط، الكمية)",
        },
        { status: 400 }
      );
    }

    const { serviceId: svcId, link, quantity: qty } = validation.data;

    const service = await prisma.service.findUnique({
      where: { id: svcId },
      include: { provider: true },
    });

    if (!service || !service.isActive || service.isHidden) {
      return NextResponse.json({ error: "هذه الخدمة غير متاحة حالياً" }, { status: 400 });
    }

    if (qty < service.minQuantity) {
      return NextResponse.json(
        { error: `الحد الأدنى للطلب هو ${service.minQuantity.toLocaleString()}` },
        { status: 400 }
      );
    }

    if (qty > service.maxQuantity) {
      return NextResponse.json(
        { error: `الحد الأقصى للطلب هو ${service.maxQuantity.toLocaleString()}` },
        { status: 400 }
      );
    }

    const rawCharge = (Number(service.rate) * qty) / 1000;
    const charge = Math.ceil(rawCharge * 10000) / 10000;
    if (!Number.isFinite(rawCharge) || rawCharge <= 0 || !Number.isFinite(charge) || charge <= 0) {
      return NextResponse.json({ error: "سعر هذه الخدمة غير صالح حالياً" }, { status: 400 });
    }
    const clientIp = getClientIp(req);

    // Atomically verify active status + sufficient balance inside transaction before debiting
    const debitResult = await createOrderWithAtomicBalance({
      userId: user.id,
      serviceId: service.id,
      serviceName: service.name,
      link: link.trim(),
      quantity: qty,
      charge,
      ipAddress: clientIp,
    });

    if (!debitResult.ok) {
      return NextResponse.json(
        {
          error: `رصيدك الحالي ($${debitResult.currentBalance.toFixed(2)}) غير كافٍ. تكلفة الطلب هي $${charge.toFixed(2)}`,
        },
        { status: 400 }
      );
    }

    const order = debitResult.order;

    // If connected to remote provider, forward order and save external order ID
    if (service.provider && service.providerServiceId) {
      try {
        const client = new SMMProviderClient(
          service.provider.url,
          service.provider.apiKey,
          service.provider.username || undefined
        );
        const provResult = await client.createOrder({
          service: service.providerServiceId,
          link: link.trim(),
          quantity: qty,
        });
        if (provResult?.order) {
          await prisma.order.update({
            where: { id: order.id },
            data: { providerOrderId: String(provResult.order) },
          });
        }
      } catch (err) {
        console.error("Warning: Order placed locally, but provider forward failed:", err);
      }
    }

    return NextResponse.json({
      success: true,
      message: "تم تنفيذ الطلب وخصم المبلغ من رصيدك بنجاح!",
      data: {
        orderId: order.id,
        serviceName: order.serviceName,
        charge: order.charge,
        quantity: order.quantity,
        newBalance: debitResult.newBalance,
      },
    });
  } catch (error: unknown) {
    console.error("POST /api/orders error:", error);
    return NextResponse.json(
      { error: "حدث خطأ أثناء تنفيذ الطلب، يرجى المحاولة لاحقاً" },
      { status: 500 }
    );
  }
}

