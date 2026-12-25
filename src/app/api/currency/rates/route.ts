import { NextRequest, NextResponse } from "next/server";
import { getUsdToEgpRate } from "@/lib/exchange-rate";
import { getSessionFromRequest } from "@/lib/session";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const requestedRefresh = searchParams.get("refresh") === "1";

  let allowForceRefresh = false;
  if (requestedRefresh) {
    // Only allow authenticated admins to trigger an upstream Binance P2P refresh,
    // and enforce a mandatory 60-second global cooldown to prevent upstream flooding.
    const adminSession = getSessionFromRequest(req, "admin:manage");
    if (adminSession) {
      const refreshLimit = await checkRateLimit("currency:rates:global-refresh", {
        limit: 1,
        windowMs: 60 * 1000,
      });
      allowForceRefresh = refreshLimit.allowed;
    }
  }

  const info = await getUsdToEgpRate(allowForceRefresh);

  return NextResponse.json({
    success: true,
    base: "USDT",
    target: "EGP",
    rate: info.rate,
    source: info.source,
    cached: info.cached,
    lastUpdated: info.lastUpdated,
  });
}
