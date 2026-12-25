import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SMMProviderClient } from "@/lib/provider-api";
import { REGEX } from "@/lib/validators";
import { getClientIp } from "@/lib/request-ip";
import { createOrderWithAtomicBalance } from "@/lib/order-create";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";
import { hashUserApiKey } from "@/lib/secret-crypto";

async function parseBody(req: NextRequest): Promise<Record<string, any>> {
  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    try {
      return await req.json();
    } catch {
      return {};
    }
  }

  if (
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data")
  ) {
    try {
      const formData = await req.formData();
      const obj: Record<string, any> = {};
      formData.forEach((val, key) => {
        obj[key] = typeof val === "string" ? val : val.name;
      });
      return obj;
    } catch {
      // fallback to text parse
      try {
        const text = await req.text();
        const searchParams = new URLSearchParams(text);
        const obj: Record<string, any> = {};
        searchParams.forEach((val, key) => {
          obj[key] = val;
        });
        return obj;
      } catch {
        return {};
      }
    }
  }

  // Fallback to URL search parameters
  const obj: Record<string, any> = {};
  req.nextUrl.searchParams.forEach((val, key) => {
    obj[key] = val;
  });
  return obj;
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req) || "unknown";
    const v2Limit = await checkRateLimit(`v2:ip:${clientIp}`, {
      limit: 120,
      windowMs: 60 * 1000,
    });
    if (!v2Limit.allowed) {
      return rateLimitExceededResponse(v2Limit.retryAfterSeconds, "Rate limit exceeded");
    }

    const params = await parseBody(req);
    const action = params.action ? String(params.action).toLowerCase().trim() : "";
    const key = params.key ? String(params.key).trim() : "";

    if (!REGEX.API_V2_ACTION.test(action)) {
      return NextResponse.json({ error: "Incorrect action" }, { status: 400 });
    }

    // 1. ACTION: SERVICES (Public list or authenticated)
    if (action === "services") {
      const services = await prisma.service.findMany({
        where: { isActive: true, isHidden: false },
        include: { category: true },
        orderBy: { id: "asc" },
      });

      const formatted = services.map((s) => ({
        service: s.id,
        name: s.name,
        type: s.type || "Default",
        category: s.category?.name || "General",
        rate: s.rate.toFixed(4),
        min: String(s.minQuantity),
        max: String(s.maxQuantity),
        desc: s.description || "",
        dripfeed: false,
        refill: false,
        cancel: false,
      }));

      return NextResponse.json(formatted);
    }

    // Require API Key for all remaining actions
    if (!key || !REGEX.API_KEY.test(key)) {
      const badKeyLimit = await checkRateLimit(`v2:badkey:${clientIp}`, {
        limit: 20,
        windowMs: 5 * 60 * 1000,
      });
      if (!badKeyLimit.allowed) {
        return rateLimitExceededResponse(badKeyLimit.retryAfterSeconds, "Too many invalid API key attempts");
      }
      return NextResponse.json({ error: "Invalid or missing API key" }, { status: 401 });
    }

    const hashedKey = hashUserApiKey(key);
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ apiKey: hashedKey }, { apiKey: key }],
      },
    });

    if (!user) {
      const badKeyLimit = await checkRateLimit(`v2:badkey:${clientIp}`, {
        limit: 20,
        windowMs: 5 * 60 * 1000,
      });
      if (!badKeyLimit.allowed) {
        return rateLimitExceededResponse(badKeyLimit.retryAfterSeconds, "Too many invalid API key attempts");
      }
      return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
    }

    if (user.status !== "active") {
      return NextResponse.json({ error: "Account is suspended or banned" }, { status: 403 });
    }

    // 2. ACTION: BALANCE
    if (action === "balance") {
      return NextResponse.json({
        balance: user.balance.toFixed(2),
        currency: "USD",
      });
    }

    // 3. ACTION: ADD ORDER
    if (action === "add") {
      const rawService = String(params.service ?? "").trim();
      const link = String(params.link ?? "").trim();
      const rawQuantity = String(params.quantity ?? "").trim();
      const rawRuns = params.runs !== undefined ? String(params.runs).trim() : "";
      const rawInterval = params.interval !== undefined ? String(params.interval).trim() : "";

      if (
        !REGEX.POSITIVE_INT.test(rawService) ||
        !REGEX.HTTP_URL.test(link) ||
        !REGEX.POSITIVE_INT.test(rawQuantity)
      ) {
        return NextResponse.json(
          { error: "Missing or invalid parameters (service, valid link, quantity)" },
          { status: 400 }
        );
      }

      if (rawRuns || rawInterval) {
        return NextResponse.json(
          { error: "Drip-feed (runs/interval) is not supported" },
          { status: 400 }
        );
      }

      const serviceId = parseInt(rawService, 10);
      const quantity = parseInt(rawQuantity, 10);

      const service = await prisma.service.findUnique({
        where: { id: serviceId },
        include: { provider: true },
      });

      if (!service || !service.isActive || service.isHidden) {
        return NextResponse.json({ error: "Service not found or disabled" }, { status: 400 });
      }

      if (quantity < service.minQuantity) {
        return NextResponse.json(
          { error: `Minimum quantity is ${service.minQuantity}` },
          { status: 400 }
        );
      }

      if (quantity > service.maxQuantity) {
        return NextResponse.json(
          { error: `Maximum quantity is ${service.maxQuantity}` },
          { status: 400 }
        );
      }

      const rawCharge = (Number(service.rate) * quantity) / 1000;
      const charge = Math.ceil(rawCharge * 10000) / 10000;
      if (!Number.isFinite(rawCharge) || rawCharge <= 0 || !Number.isFinite(charge) || charge <= 0) {
        return NextResponse.json({ error: "Service rate is invalid" }, { status: 400 });
      }
      const clientIp = getClientIp(req);

      // Atomically verify active status + sufficient balance inside transaction
      const debitResult = await createOrderWithAtomicBalance({
        userId: user.id,
        serviceId: service.id,
        serviceName: service.name,
        link,
        quantity,
        charge,
        ipAddress: clientIp,
      });

      if (!debitResult.ok) {
        return NextResponse.json({ error: "Not enough funds on balance" }, { status: 400 });
      }

      const newOrder = debitResult.order;

      // If connected to remote provider, optionally forward order and store external ID
      if (service.provider && service.providerServiceId) {
        try {
          const client = new SMMProviderClient(
            service.provider.url,
            service.provider.apiKey,
            service.provider.username || undefined
          );
          const provResult = await client.createOrder({
            service: service.providerServiceId,
            link,
            quantity,
          });
          if (provResult?.order) {
            await prisma.order.update({
              where: { id: newOrder.id },
              data: { providerOrderId: String(provResult.order) },
            });
          }
        } catch (provErr) {
          console.error("Failed to forward order to remote provider:", provErr);
          // Order remains recorded in database
        }
      }

      return NextResponse.json({ order: newOrder.id });
    }

    // 4. ACTION: STATUS (Single or Multiple)
    if (action === "status") {
      // Multiple orders check
      if (params.orders) {
        const rawOrders = String(params.orders).trim();
        if (!REGEX.ORDER_ID_LIST.test(rawOrders)) {
          return NextResponse.json({ error: "Invalid orders parameter" }, { status: 400 });
        }
        const orderIds = rawOrders
          .split(",")
          .map((id) => parseInt(id.trim(), 10))
          .filter((id) => !isNaN(id));

        const orders = await prisma.order.findMany({
          where: {
            id: { in: orderIds },
            userId: user.id,
          },
        });

        const result: Record<string, any> = {};
        for (const id of orderIds) {
          const found = orders.find((o) => o.id === id);
          if (found) {
            result[String(id)] = {
              charge: found.charge.toFixed(2),
              start_count: String(found.startCount || 0),
              status: found.status,
              remains: String(found.remains || 0),
              currency: "USD",
            };
          } else {
            result[String(id)] = { error: "Incorrect order ID" };
          }
        }

        return NextResponse.json(result);
      }

      // Single order check
      const rawOrderId = String(params.order ?? "").trim();
      if (!REGEX.POSITIVE_INT.test(rawOrderId)) {
        return NextResponse.json({ error: "Valid Order ID is required" }, { status: 400 });
      }
      const orderId = parseInt(rawOrderId, 10);

      const order = await prisma.order.findFirst({
        where: {
          id: orderId,
          userId: user.id,
        },
      });

      if (!order) {
        return NextResponse.json({ error: "Incorrect order ID" }, { status: 400 });
      }

      return NextResponse.json({
        charge: order.charge.toFixed(2),
        start_count: String(order.startCount || 0),
        status: order.status,
        remains: String(order.remains || 0),
        currency: "USD",
      });
    }

    // 5. ACTION: REFILL (Single or Multiple)
    if (action === "refill") {
      if (params.orders) {
        const rawOrders = String(params.orders).trim();
        if (!REGEX.ORDER_ID_LIST.test(rawOrders)) {
          return NextResponse.json({ error: "Invalid orders parameter" }, { status: 400 });
        }
        const orderIds = rawOrders
          .split(",")
          .map((id) => parseInt(id.trim(), 10))
          .filter((id) => !isNaN(id));

        const orders = await prisma.order.findMany({
          where: { id: { in: orderIds }, userId: user.id },
          include: { service: { include: { provider: true } } },
        });

        const results = await Promise.all(
          orderIds.map(async (id) => {
            const ord = orders.find((o) => o.id === id);
            if (!ord) {
              return { order: id, refill: { error: "Incorrect order ID" } };
            }
            if (ord.providerOrderId && ord.service?.provider) {
              try {
                const client = new SMMProviderClient(
                  ord.service.provider.url,
                  ord.service.provider.apiKey,
                  ord.service.provider.username || undefined
                );
                const provRefill = await client.requestRefill(ord.providerOrderId);
                if (provRefill?.error) {
                  return { order: id, refill: { error: provRefill.error } };
                }
                return { order: id, refill: Number(provRefill?.refill) || ord.id };
              } catch {
                return { order: id, refill: ord.id };
              }
            }
            return { order: id, refill: ord.id };
          })
        );

        return NextResponse.json(results);
      }

      const rawOrderId = String(params.order ?? "").trim();
      if (!REGEX.POSITIVE_INT.test(rawOrderId)) {
        return NextResponse.json({ error: "Valid Order ID is required" }, { status: 400 });
      }
      const orderId = parseInt(rawOrderId, 10);
      const ord = await prisma.order.findFirst({
        where: { id: orderId, userId: user.id },
        include: { service: { include: { provider: true } } },
      });

      if (!ord) {
        return NextResponse.json({ error: "Incorrect order ID" }, { status: 400 });
      }

      let refillId = String(ord.id);
      if (ord.providerOrderId && ord.service?.provider) {
        try {
          const client = new SMMProviderClient(
            ord.service.provider.url,
            ord.service.provider.apiKey,
            ord.service.provider.username || undefined
          );
          const provRefill = await client.requestRefill(ord.providerOrderId);
          if (provRefill?.error) {
            return NextResponse.json({ error: provRefill.error }, { status: 400 });
          }
          if (provRefill?.refill) refillId = String(provRefill.refill);
        } catch {
          // fallback to local order ID reference
        }
      }

      return NextResponse.json({ refill: refillId });
    }

    // 6. ACTION: REFILL STATUS (Single or Multiple)
    if (action === "refill_status") {
      if (params.refills) {
        const rawRefills = String(params.refills).trim();
        if (!REGEX.ORDER_ID_LIST.test(rawRefills)) {
          return NextResponse.json({ error: "Invalid refills parameter" }, { status: 400 });
        }
        const refillIds = rawRefills
          .split(",")
          .map((id) => parseInt(id.trim(), 10))
          .filter((id) => !isNaN(id));

        const orders = await prisma.order.findMany({
          where: { id: { in: refillIds }, userId: user.id },
        });

        const results = refillIds.map((id) => {
          const found = orders.find((o) => o.id === id);
          if (!found) {
            return { refill: id, status: { error: "Refill not found" } };
          }
          const statusLabel =
            found.status === "completed"
              ? "Completed"
              : found.status === "cancelled"
                ? "Rejected"
                : "In progress";
          return { refill: id, status: statusLabel };
        });

        return NextResponse.json(results);
      }

      const rawRefillId = String(params.refill ?? "").trim();
      if (!REGEX.POSITIVE_INT.test(rawRefillId)) {
        return NextResponse.json({ error: "Valid Refill ID is required" }, { status: 400 });
      }
      const refillId = parseInt(rawRefillId, 10);
      const found = await prisma.order.findFirst({
        where: { id: refillId, userId: user.id },
      });
      if (!found) {
        return NextResponse.json({ error: "Refill not found" }, { status: 400 });
      }
      const statusLabel =
        found.status === "completed"
          ? "Completed"
          : found.status === "cancelled"
            ? "Rejected"
            : "In progress";
      return NextResponse.json({ status: statusLabel });
    }

    // 7. ACTION: CANCEL (Multiple)
    if (action === "cancel") {
      const rawOrders = String(params.orders ?? params.order ?? "").trim();
      if (!REGEX.ORDER_ID_LIST.test(rawOrders)) {
        return NextResponse.json({ error: "Invalid orders parameter" }, { status: 400 });
      }
      const orderIds = Array.from(
        new Set(
          rawOrders
            .split(",")
            .map((id) => parseInt(id.trim(), 10))
            .filter((id) => !isNaN(id))
        )
      );

      const orders = await prisma.order.findMany({
        where: { id: { in: orderIds }, userId: user.id },
        include: { service: { include: { provider: true } } },
      });

      const results = [];
      for (const id of orderIds) {
        const ord = orders.find((o) => o.id === id);
        if (!ord) {
          results.push({ order: id, cancel: { error: "Incorrect order ID" } });
          continue;
        }
        if (
          ord.status === "completed" ||
          ord.status === "cancelled" ||
          ord.status === "refunded" ||
          ord.status === "partial"
        ) {
          results.push({ order: id, cancel: { error: "Order cannot be cancelled" } });
          continue;
        }

        // Provider-linked orders: NEVER auto-refund immediately.
        // Forward cancel request to upstream provider; refund occurs atomically in order-sync.ts
        // only once the provider confirms the order is actually cancelled.
        if (ord.providerOrderId) {
          if (!ord.service?.provider) {
            results.push({ order: id, cancel: { error: "Provider not available for cancellation" } });
            continue;
          }
          try {
            const client = new SMMProviderClient(
              ord.service.provider.url,
              ord.service.provider.apiKey,
              ord.service.provider.username || undefined
            );
            const provRes = await client.requestCancel(ord.providerOrderId);
            if (provRes && typeof provRes === "object" && "error" in provRes && provRes.error) {
              results.push({ order: id, cancel: { error: "Order cannot be cancelled by provider" } });
              continue;
            }
            results.push({ order: id, cancel: 1 });
          } catch {
            results.push({ order: id, cancel: { error: "Failed to request cancellation from provider" } });
          }
          continue;
        }

        // Local-only orders (no providerOrderId): atomic conditional cancel & refund
        const cancelledLocally = await prisma.$transaction(async (tx) => {
          const claimed = await tx.order.updateMany({
            where: {
              id: ord.id,
              userId: user.id,
              providerOrderId: null,
              status: { in: ["pending", "processing", "in_progress"] },
            },
            data: { status: "cancelled" },
          });
          if (claimed.count === 0) {
            return false;
          }

          const ordCharge = Number(ord.charge);
          if (ordCharge > 0) {
            const updatedUser = await tx.user.update({
              where: { id: ord.userId },
              data: { balance: { increment: ordCharge } },
              select: { balance: true },
            });
            const balanceAfter = Number(updatedUser.balance);
            const balanceBefore = parseFloat((balanceAfter - ordCharge).toFixed(4));
            await tx.transaction.create({
              data: {
                userId: ord.userId,
                type: "refund",
                amount: ordCharge,
                balanceBefore,
                balanceAfter,
                description: `API v2 cancel refund for order ${ord.id}`,
              },
            });
          }
          return true;
        });

        results.push(
          cancelledLocally
            ? { order: id, cancel: 1 }
            : { order: id, cancel: { error: "Order cannot be cancelled" } }
        );
      }

      return NextResponse.json(results);
    }

    return NextResponse.json({ error: "Incorrect request" }, { status: 400 });
  } catch (error: unknown) {
    console.error("API v2 error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  // Support GET /api/v2?action=services as per standard
  const action = req.nextUrl.searchParams.get("action");
  if (action === "services") {
    return POST(req);
  }
  return NextResponse.json({
    message: "SMM Lacost API v2 is active. Please use HTTP POST.",
    docs: "/api",
  });
}

