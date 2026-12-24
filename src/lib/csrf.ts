import { NextResponse, type NextRequest } from "next/server";
import { SITE_URL } from "@/lib/site-url";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function extractHostFromUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    return new URL(withProtocol).host.toLowerCase();
  } catch {
    return null;
  }
}

function getAllowedHosts(): Set<string> {
  const allowed = new Set<string>();

  const candidates = [
    SITE_URL,
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.DOMAIN,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  ];

  for (const candidate of candidates) {
    const host = extractHostFromUrl(candidate);
    if (host) {
      allowed.add(host);
    }
  }

  return allowed;
}

function isLocalDevHost(host: string): boolean {
  if (process.env.NODE_ENV === "production") return false;
  return (
    host === "localhost" ||
    host.startsWith("localhost:") ||
    host === "127.0.0.1" ||
    host.startsWith("127.0.0.1:") ||
    host === "[::1]" ||
    host.startsWith("[::1]:")
  );
}

function isAllowedHost(host: string, allowedHosts: Set<string>): boolean {
  const normalized = host.trim().toLowerCase();
  if (!normalized) return false;
  if (allowedHosts.has(normalized)) return true;
  if (isLocalDevHost(normalized)) return true;
  return false;
}

/**
 * Verifies same-origin browser headers on state-changing requests to defend against CSRF.
 *
 * - Compares Origin / Referer strictly against configured SITE_URL hosts (and localhost in dev),
 *   never trusting client-spoofable X-Forwarded-Host.
 * - Rejects mutating requests when Origin & Referer are both absent unless Sec-Fetch-Site is "same-origin".
 */
export function verifySameOriginRequest(
  req: NextRequest | Request
): NextResponse | null {
  const method = req.method?.toUpperCase() || "GET";
  if (!MUTATING_METHODS.has(method)) {
    return null;
  }

  const fetchSite = req.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return NextResponse.json(
      {
        success: false,
        error: "طلب مرفوض (CSRF)",
        message: "Forbidden cross-site request",
      },
      { status: 403 }
    );
  }

  const allowedHosts = getAllowedHosts();

  const originHeader = req.headers.get("origin");
  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      if (!isAllowedHost(originHost, allowedHosts)) {
        return NextResponse.json(
          {
            success: false,
            error: "مصدر الطلب غير مصرح به",
            message: "Invalid origin",
          },
          { status: 403 }
        );
      }
      return null;
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: "مصدر الطلب غير صالح",
          message: "Invalid origin",
        },
        { status: 403 }
      );
    }
  }

  const refererHeader = req.headers.get("referer");
  if (refererHeader) {
    try {
      const refererHost = new URL(refererHeader).host.toLowerCase();
      if (!isAllowedHost(refererHost, allowedHosts)) {
        return NextResponse.json(
          {
            success: false,
            error: "مرجع الطلب غير مصرح به",
            message: "Invalid referer",
          },
          { status: 403 }
        );
      }
      return null;
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: "مرجع الطلب غير صالح",
          message: "Invalid referer",
        },
        { status: 403 }
      );
    }
  }

  // Both Origin and Referer are missing: only allow if browser explicitly asserts same-origin
  if (fetchSite === "same-origin") {
    return null;
  }

  return NextResponse.json(
    {
      success: false,
      error: "تعذر التحقق من مصدر الطلب (CSRF)",
      message: "Missing Origin/Referer headers",
    },
    { status: 403 }
  );
}
