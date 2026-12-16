import crypto from "crypto";
import type { NextRequest } from "next/server";

export const GOOGLE_OAUTH_COOKIE = "lacost_google_oauth";
const GOOGLE_OAUTH_TTL_SECONDS = 10 * 60; // 10 minutes
const GOOGLE_TIMEOUT_MS = 15_000;

export function getGoogleOAuthConfig() {
  return {
    clientId: process.env.GOOGLE_CLIENT_ID?.trim() || "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim() || "",
    redirectUri: process.env.GOOGLE_REDIRECT_URI?.trim() || "",
  };
}

export function isGoogleOAuthEnabled(): boolean {
  const { clientId, clientSecret } = getGoogleOAuthConfig();
  return Boolean(clientId && clientSecret);
}

export function getGoogleRedirectUri(request: NextRequest): string {
  const { redirectUri } = getGoogleOAuthConfig();
  if (redirectUri) return redirectUri;

  const configuredSite = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const origin = (configuredSite || request.nextUrl.origin).replace(/\/+$/, "");
  return `${origin}/api/auth/google/callback`;
}

export interface GoogleOAuthStatePayload {
  state: string;
  codeVerifier: string;
  returnTo: "/login" | "/register";
}

export function createGoogleOAuthState(returnTo: "/login" | "/register" = "/login") {
  const state = crypto.randomBytes(24).toString("hex");
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");

  return {
    state,
    codeVerifier,
    codeChallenge,
    cookieValue: Buffer.from(
      JSON.stringify({ state, codeVerifier, returnTo } satisfies GoogleOAuthStatePayload),
      "utf8"
    ).toString("base64url"),
    maxAge: GOOGLE_OAUTH_TTL_SECONDS,
  };
}

export function parseGoogleOAuthCookie(raw: string | undefined): GoogleOAuthStatePayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Partial<GoogleOAuthStatePayload>;
    if (
      typeof parsed.state === "string" &&
      parsed.state.length >= 16 &&
      typeof parsed.codeVerifier === "string" &&
      parsed.codeVerifier.length >= 16
    ) {
      return {
        state: parsed.state,
        codeVerifier: parsed.codeVerifier,
        returnTo: parsed.returnTo === "/register" ? "/register" : "/login",
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function buildGoogleAuthUrl(params: {
  redirectUri: string;
  state: string;
  codeChallenge: string;
}): string {
  const { clientId } = getGoogleOAuthConfig();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export interface GoogleUserProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

export async function exchangeGoogleCodeForProfile(params: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}): Promise<GoogleUserProfile> {
  const { clientId, clientSecret } = getGoogleOAuthConfig();

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: params.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: params.redirectUri,
      grant_type: "authorization_code",
      code_verifier: params.codeVerifier,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
  });

  const tokenData = (await tokenRes.json().catch(() => null)) as Record<string, unknown> | null;
  const accessToken = typeof tokenData?.access_token === "string" ? tokenData.access_token : "";
  if (!tokenRes.ok || !accessToken) {
    throw new Error(
      String(tokenData?.error_description || tokenData?.error || `Google token exchange failed (${tokenRes.status})`)
    );
  }

  const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
  });

  const profileData = (await profileRes.json().catch(() => null)) as Record<string, unknown> | null;
  if (!profileRes.ok || !profileData || typeof profileData.email !== "string") {
    throw new Error(`Google userinfo request failed (${profileRes.status})`);
  }

  return {
    sub: String(profileData.sub || ""),
    email: profileData.email.trim().toLowerCase(),
    emailVerified: Boolean(profileData.email_verified),
    name: typeof profileData.name === "string" ? profileData.name.trim() : undefined,
  };
}

/**
 * Generates a clean base username from the user's Gmail address (e.g. ahmed.ali@gmail.com -> ahmed_ali).
 */
export function deriveBaseUsername(email: string): string {
  const localPart = (email.split("@")[0] || "user").toLowerCase();
  const cleaned = localPart.replace(/[^a-z0-9_]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
  const base = cleaned.length >= 3 ? cleaned : `user_${cleaned || "gm"}`;
  return base.slice(0, 20);
}
