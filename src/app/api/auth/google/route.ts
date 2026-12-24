import { NextRequest, NextResponse } from "next/server";
import {
  GOOGLE_OAUTH_COOKIE,
  buildGoogleAuthUrl,
  createGoogleOAuthState,
  getGoogleRedirectUri,
  isGoogleOAuthEnabled,
} from "@/lib/google-oauth";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request-ip";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const fromParam = request.nextUrl.searchParams.get("from");
  const returnTo: "/login" | "/register" = fromParam === "register" ? "/register" : "/login";

  if (!isGoogleOAuthEnabled()) {
    return NextResponse.redirect(new URL(`${returnTo}?oauth_error=not_configured`, request.url));
  }

  const clientIp = getClientIp(request) || "unknown";
  const limit = await checkRateLimit(`google-oauth:ip:${clientIp}`, {
    limit: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.redirect(new URL(`${returnTo}?oauth_error=rate_limited`, request.url));
  }

  const redirectUri = getGoogleRedirectUri(request);
  const { state, codeChallenge, cookieValue, maxAge } = createGoogleOAuthState(returnTo);
  const authUrl = buildGoogleAuthUrl({ redirectUri, state, codeChallenge });

  const response = NextResponse.redirect(authUrl);
  response.cookies.set(GOOGLE_OAUTH_COOKIE, cookieValue, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });

  return response;
}
