import type { NextRequest } from "next/server";

const IPV4_REGEX = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const IPV6_REGEX = /^[0-9a-fA-F:]+$/;

function normalizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^::ffff:/i, "").trim();
  const safe = cleaned.replace(/[^0-9a-fA-F.:]/g, "").slice(0, 45);
  if (!safe) return null;
  if (IPV4_REGEX.test(safe) || (safe.includes(":") && IPV6_REGEX.test(safe))) {
    return safe;
  }
  return null;
}

/**
 * Takes the RIGHT-MOST (last) IP from a comma-separated forwarded header.
 * Reverse proxies (Caddy, Nginx, Vercel, Render) append the real connecting peer
 * IP at the end of X-Forwarded-For; taking index [0] allows attackers to spoof
 * arbitrary IPs and bypass IP-based rate limits.
 */
function extractLastForwardedIp(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const parts = headerValue
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    const ip = normalizeIp(parts[i]);
    if (ip) return ip;
  }
  return null;
}

/**
 * Extracts and normalizes the trusted client IP address from reverse-proxy headers.
 *
 * Priority:
 * 1. Explicit `TRUSTED_IP_HEADER` env override (if configured by deployer).
 * 2. On Vercel (`VERCEL=1`): `x-real-ip` -> last `x-vercel-forwarded-for` -> last `x-forwarded-for`.
 * 3. Behind Cloudflare (`TRUST_CLOUDFLARE=true`): `cf-connecting-ip`.
 * 4. Standard reverse proxy (Caddy / Nginx): `x-real-ip` (overwritten by proxy) -> last `x-forwarded-for`.
 */
export function getClientIp(req: NextRequest | Request): string | null {
  const customHeader = process.env.TRUSTED_IP_HEADER?.trim().toLowerCase();
  if (customHeader) {
    const customVal = req.headers.get(customHeader);
    const parsed = customVal?.includes(",")
      ? extractLastForwardedIp(customVal)
      : normalizeIp(customVal);
    if (parsed) return parsed;
  }

  if (process.env.VERCEL === "1") {
    return (
      normalizeIp(req.headers.get("x-real-ip")) ||
      extractLastForwardedIp(req.headers.get("x-vercel-forwarded-for")) ||
      extractLastForwardedIp(req.headers.get("x-forwarded-for")) ||
      null
    );
  }

  if (process.env.TRUST_CLOUDFLARE === "true") {
    const cfIp = normalizeIp(req.headers.get("cf-connecting-ip"));
    if (cfIp) return cfIp;
  }

  return (
    normalizeIp(req.headers.get("x-real-ip")) ||
    extractLastForwardedIp(req.headers.get("x-forwarded-for")) ||
    null
  );
}
