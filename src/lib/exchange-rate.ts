export type ExchangeRateSource = "binance_p2p" | "er_api" | "fallback";

export interface UsdToEgpRateInfo {
  rate: number;
  source: ExchangeRateSource;
  cached: boolean;
  lastUpdated: string;
}

const CACHE_DURATION_MS = 30 * 60 * 1000; // 30 minutes
const DEFAULT_FALLBACK_RATE = 55.0;

let cachedRate: number | null = null;
let cachedSource: ExchangeRateSource = "fallback";
let lastFetched = 0;
let inFlightFetch: Promise<UsdToEgpRateInfo> | null = null;

async function queryBinanceP2P(merchantOnly: boolean): Promise<number[]> {
  const res = await fetch(
    "https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search",
    {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "Mozilla/5.0",
      },
      body: JSON.stringify({
        asset: "USDT",
        fiat: "EGP",
        merchantCheck: merchantOnly,
        page: 1,
        payTypes: [],
        publisherType: merchantOnly ? "merchant" : null,
        rows: 5,
        tradeType: "BUY",
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Binance P2P responded with status ${res.status}`);
  }

  const json = await res.json();
  const rows = Array.isArray(json?.data) ? json.data : [];
  return rows
    .map((item: { adv?: { price?: string | number } }) => Number(item?.adv?.price))
    .filter((n: number) => Number.isFinite(n) && n > 10 && n < 500);
}

async function fetchBinanceUsdtEgpRate(): Promise<number> {
  let prices = await queryBinanceP2P(true);
  if (prices.length === 0) {
    prices = await queryBinanceP2P(false);
  }
  if (prices.length === 0) {
    throw new Error("No valid USDT/EGP offers returned by Binance P2P");
  }
  const avg = prices.reduce((sum, p) => sum + p, 0) / prices.length;
  return parseFloat(avg.toFixed(2));
}

async function fetchFallbackForexRate(): Promise<number> {
  const res = await fetch("https://open.er-api.com/v6/latest/USD", {
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    throw new Error(`ExchangeRate API responded with status ${res.status}`);
  }
  const data = await res.json();
  const liveRate = data?.rates?.EGP;
  if (typeof liveRate !== "number" || !Number.isFinite(liveRate) || liveRate <= 0) {
    throw new Error("Invalid EGP rate returned by fallback provider");
  }
  return parseFloat(liveRate.toFixed(2));
}

async function resolveLiveRate(): Promise<UsdToEgpRateInfo> {
  const now = Date.now();

  try {
    const binanceRate = await fetchBinanceUsdtEgpRate();
    cachedRate = binanceRate;
    cachedSource = "binance_p2p";
    lastFetched = now;
    return {
      rate: binanceRate,
      source: "binance_p2p",
      cached: false,
      lastUpdated: new Date(lastFetched).toISOString(),
    };
  } catch (binanceErr) {
    console.error("Binance P2P USDT/EGP fetch failed:", binanceErr);
  }

  try {
    const erRate = await fetchFallbackForexRate();
    cachedRate = erRate;
    cachedSource = "er_api";
    lastFetched = now;
    return {
      rate: erRate,
      source: "er_api",
      cached: false,
      lastUpdated: new Date(lastFetched).toISOString(),
    };
  } catch (erErr) {
    console.error("Fallback forex EGP fetch failed:", erErr);
  }

  return {
    rate: cachedRate ?? DEFAULT_FALLBACK_RATE,
    source: cachedRate ? cachedSource : "fallback",
    cached: Boolean(cachedRate),
    lastUpdated: new Date(lastFetched || now).toISOString(),
  };
}

/**
 * Fetches the live daily USDT -> EGP exchange rate from Binance P2P (with caching and fallbacks).
 */
export async function getUsdToEgpRate(forceRefresh = false): Promise<UsdToEgpRateInfo> {
  const now = Date.now();

  if (!forceRefresh && cachedRate && now - lastFetched < CACHE_DURATION_MS) {
    return {
      rate: cachedRate,
      source: cachedSource,
      cached: true,
      lastUpdated: new Date(lastFetched).toISOString(),
    };
  }

  if (!inFlightFetch) {
    inFlightFetch = resolveLiveRate().finally(() => {
      inFlightFetch = null;
    });
  }

  return inFlightFetch;
}
