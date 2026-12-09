import type { NextRequest } from "next/server";

/**
 * Extracts and normalizes the client IP address from reverse-proxy headers.
 * Strips IPv6-mapped IPv4 prefixes and truncates to 45 characters (max IPv6 length).
 */
export function getClientIp(req: NextRequest | Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  const raw =
    (forwarded ? forwarded.split(",")[0]?.trim() : null) ||
    req.headers.get("cf-connecting-ip")?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    null;

  if (!raw) return null;

  const normalized = raw.replace(/^::ffff:/i, "").trim();
  const safe = normalized.replace(/[^0-9a-fA-F.:]/g, "").slice(0, 45);
  return safe || null;
}
