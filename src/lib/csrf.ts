import { NextResponse, type NextRequest } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function normalizeHost(rawHost: string | null): string | null {
  if (!rawHost) return null;
  return rawHost.split(",")[0].trim().toLowerCase();
}

/**
 * Verifies same-origin browser headers on state-changing requests to defend against CSRF.
 */
export function verifySameOriginRequest(
  req: NextRequest | Request
): NextResponse | null {
  const method = req.method?.toUpperCase() || "GET";
  if (!MUTATING_METHODS.has(method)) {
    return null;
  }

  const fetchSite = req.headers.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite === "cross-site") {
    return NextResponse.json(
      { success: false, error: "طلب مرفوض (CSRF)", message: "Forbidden cross-site request" },
      { status: 403 }
    );
  }

  const expectedHost =
    normalizeHost(req.headers.get("x-forwarded-host")) ||
    normalizeHost(req.headers.get("host"));

  if (!expectedHost) {
    return null;
  }

  const originHeader = req.headers.get("origin");
  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      if (originHost !== expectedHost) {
        return NextResponse.json(
          { success: false, error: "مصدر الطلب غير مصرح به", message: "Invalid origin" },
          { status: 403 }
        );
      }
      return null;
    } catch {
      return NextResponse.json(
        { success: false, error: "مصدر الطلب غير صالح", message: "Invalid origin" },
        { status: 403 }
      );
    }
  }

  const refererHeader = req.headers.get("referer");
  if (refererHeader) {
    try {
      const refererHost = new URL(refererHeader).host.toLowerCase();
      if (refererHost !== expectedHost) {
        return NextResponse.json(
          { success: false, error: "مرجع الطلب غير مصرح به", message: "Invalid referer" },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        { success: false, error: "مرجع الطلب غير صالح", message: "Invalid referer" },
        { status: 403 }
      );
    }
  }

  return null;
}
