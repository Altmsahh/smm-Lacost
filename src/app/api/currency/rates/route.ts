import { NextRequest, NextResponse } from "next/server";
import { getUsdToEgpRate } from "@/lib/exchange-rate";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const forceRefresh = searchParams.get("refresh") === "1";

  const info = await getUsdToEgpRate(forceRefresh);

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
