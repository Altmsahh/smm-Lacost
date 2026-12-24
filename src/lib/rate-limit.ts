import { NextResponse } from "next/server";

interface Bucket {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 5000;
const globalForRateLimit = globalThis as unknown as {
  rateLimitStore?: Map<string, Bucket>;
};

const store =
  globalForRateLimit.rateLimitStore ?? new Map<string, Bucket>();
if (!globalForRateLimit.rateLimitStore) {
  globalForRateLimit.rateLimitStore = store;
}

// Atomic fixed-window counter in Redis (returns {count, pttlMs})
const REDIS_FIXED_WINDOW_LUA = `
local c = redis.call('INCR', KEYS[1])
if c == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {c, ttl}
`.trim();

function pruneExpired(now: number): void {
  if (store.size < MAX_BUCKETS) return;
  for (const [k, bucket] of store.entries()) {
    if (bucket.resetAt <= now) {
      store.delete(k);
    }
  }
  // If still oversized, clear oldest half
  if (store.size >= MAX_BUCKETS) {
    let removed = 0;
    const target = Math.floor(store.size / 2);
    for (const k of store.keys()) {
      store.delete(k);
      removed += 1;
      if (removed >= target) break;
    }
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

function checkRateLimitMemory(
  key: string,
  options: { limit: number; windowMs: number }
): RateLimitResult {
  const now = Date.now();
  pruneExpired(now);

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + options.windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, options.limit - 1),
      retryAfterSeconds: Math.ceil(options.windowMs / 1000),
    };
  }

  existing.count += 1;
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((existing.resetAt - now) / 1000)
  );

  if (existing.count > options.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, options.limit - existing.count),
    retryAfterSeconds,
  };
}

async function checkRateLimitUpstash(
  key: string,
  options: { limit: number; windowMs: number }
): Promise<RateLimitResult | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        "EVAL",
        REDIS_FIXED_WINDOW_LUA,
        "1",
        `rl:${key}`,
        String(options.windowMs),
      ]),
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    });

    if (!res.ok) {
      throw new Error(`Upstash HTTP ${res.status}`);
    }

    const data = (await res.json()) as { result?: [number, number] };
    if (!Array.isArray(data.result) || data.result.length < 2) {
      throw new Error("Unexpected Upstash EVAL response");
    }

    const count = Number(data.result[0]);
    const pttlMs = Number(data.result[1]);
    const retryAfterSeconds = Math.max(1, Math.ceil(pttlMs / 1000));

    if (count > options.limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, options.limit - count),
      retryAfterSeconds,
    };
  } catch (err) {
    console.warn("[rate-limit] Upstash Redis unavailable, falling back to memory:", err);
    return null;
  }
}

/**
 * Distributed fixed-window rate limiter.
 * Uses Upstash Redis REST API when UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN
 * are configured; falls back gracefully to per-instance in-memory Map otherwise.
 */
export async function checkRateLimit(
  key: string,
  options: { limit: number; windowMs: number }
): Promise<RateLimitResult> {
  const redisResult = await checkRateLimitUpstash(key, options);
  if (redisResult) return redisResult;
  return checkRateLimitMemory(key, options);
}

export function rateLimitExceededResponse(
  retryAfterSeconds: number,
  message = "تم إرسال عدد كبير جداً من الطلبات، يرجى المحاولة لاحقاً"
): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: message,
      message,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
      },
    }
  );
}
