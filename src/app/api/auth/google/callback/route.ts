import crypto from "crypto";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { setSessionCookie, getPermissionMaskForRole } from "@/lib/session";
import {
  GOOGLE_OAUTH_COOKIE,
  deriveBaseUsername,
  exchangeGoogleCodeForProfile,
  getGoogleRedirectUri,
  isGoogleOAuthEnabled,
  parseGoogleOAuthCookie,
  safeEqualStrings,
} from "@/lib/google-oauth";

export const dynamic = "force-dynamic";

function clearOAuthCookie(response: NextResponse) {
  response.cookies.set(GOOGLE_OAUTH_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

function redirectWithError(request: NextRequest, returnTo: string, code: string) {
  const res = NextResponse.redirect(new URL(`${returnTo}?oauth_error=${code}`, request.url));
  clearOAuthCookie(res);
  return res;
}

async function findUserByEmailWithRetry(email: string, retries = 2) {
  try {
    return await prisma.user.findUnique({ where: { email } });
  } catch (err) {
    if (retries > 0) {
      await new Promise((r) => setTimeout(r, 1200));
      return findUserByEmailWithRetry(email, retries - 1);
    }
    throw err;
  }
}

async function generateUniqueUsername(email: string): Promise<string> {
  const base = deriveBaseUsername(email);
  const exact = await prisma.user.findUnique({
    where: { username: base },
    select: { id: true },
  });
  if (!exact) return base;

  for (let i = 0; i < 6; i++) {
    const suffix = crypto.randomInt(100, 9999);
    const candidate = `${base.slice(0, 18)}_${suffix}`;
    const exists = await prisma.user.findUnique({
      where: { username: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }

  return `user_${crypto.randomBytes(4).toString("hex")}`;
}

export async function GET(request: NextRequest) {
  const stored = parseGoogleOAuthCookie(request.cookies.get(GOOGLE_OAUTH_COOKIE)?.value);
  const returnTo = stored?.returnTo || "/login";

  if (!isGoogleOAuthEnabled()) {
    return redirectWithError(request, returnTo, "not_configured");
  }

  const googleError = request.nextUrl.searchParams.get("error");
  if (googleError) {
    return redirectWithError(
      request,
      returnTo,
      googleError === "access_denied" ? "cancelled" : "google_failed"
    );
  }

  const code = request.nextUrl.searchParams.get("code") || "";
  const returnedState = request.nextUrl.searchParams.get("state") || "";

  if (!stored || !code || !returnedState || !safeEqualStrings(stored.state, returnedState)) {
    return redirectWithError(request, returnTo, "invalid_state");
  }

  try {
    const redirectUri = getGoogleRedirectUri(request);
    const profile = await exchangeGoogleCodeForProfile({
      code,
      codeVerifier: stored.codeVerifier,
      redirectUri,
    });

    if (!profile.email || !profile.emailVerified) {
      return redirectWithError(request, returnTo, "unverified_email");
    }

    let user = await findUserByEmailWithRetry(profile.email);

    if (!user) {
      const username = await generateUniqueUsername(profile.email);
      const randomSecret = crypto.randomBytes(32).toString("hex");
      const hashedPassword = await bcrypt.hash(randomSecret, 12);

      user = await prisma.user.create({
        data: {
          username,
          email: profile.email,
          password: hashedPassword,
          balance: 0.0,
          role: "user",
          status: "active",
        },
      });
    } else if (user.status === "banned" || user.status === "suspended") {
      return redirectWithError(
        request,
        returnTo,
        user.status === "banned" ? "account_banned" : "account_suspended"
      );
    } else if (user.role === "admin") {
      return redirectWithError(request, returnTo, "admin_oauth_disabled");
    } else if (user.twoFactorEnabled) {
      return redirectWithError(request, returnTo, "requires_2fa");
    }

    const destination = user.role === "admin" ? "/admin" : "/home";
    const response = NextResponse.redirect(new URL(destination, request.url));
    clearOAuthCookie(response);

    setSessionCookie(
      response,
      user.id,
      getPermissionMaskForRole(user.role),
      user.sessionVersion
    );
    if (user.preferredLanguage === "ar" || user.preferredLanguage === "en") {
      response.cookies.set("NEXT_LOCALE", user.preferredLanguage, {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });
    }

    return response;
  } catch (error) {
    console.error("Google OAuth callback error:", error);
    return redirectWithError(request, returnTo, "google_failed");
  }
}
