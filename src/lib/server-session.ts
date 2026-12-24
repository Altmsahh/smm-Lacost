import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import prisma from "./prisma";
import { verifySameOriginRequest } from "./csrf";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  getSessionFromRequest,
  getPermissionMaskForRole,
  hasPermissionBit,
  clearSessionCookies,
  type CookiePermission,
  type VerifiedCookieSession,
} from "./session";

export interface AuthorizedUserRecord {
  id: string;
  username: string;
  email: string;
  balance: number;
  role: "user" | "admin";
  status: "active" | "suspended" | "banned";
  apiKey: string | null;
  sessionVersion: number;
  createdAt: Date;
}

export type CookieAuthResult =
  | {
      authorized: true;
      user: AuthorizedUserRecord;
      permissionMask: number;
    }
  | {
      authorized: false;
      response: NextResponse;
    };

async function findUserForPermissionCheck(
  userId: string,
  retries = 1
): Promise<AuthorizedUserRecord | null> {
  try {
    const record = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        balance: true,
        role: true,
        status: true,
        apiKey: true,
        sessionVersion: true,
        createdAt: true,
      },
    });
    if (!record) return null;
    return {
      ...record,
      balance: Number(record.balance),
    } as AuthorizedUserRecord;
  } catch (err) {
    if (retries > 0) {
      await new Promise((r) => setTimeout(r, 900));
      return findUserForPermissionCheck(userId, retries - 1);
    }
    throw err;
  }
}

/**
 * Reads and verifies the session cookie and optional permission bitmask.
 * Kept separate from session.ts so proxy.ts never imports next/headers.
 */
export async function getSessionFromCookies(
  requiredPermission?: CookiePermission
): Promise<VerifiedCookieSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token, requiredPermission);
}

/**
 * Verifies BOTH the encrypted cookie permission bitmask AND the user's live
 * status & role permissions in PostgreSQL for Server Components (e.g., DashboardLayout).
 */
export async function authorizeServerCookies(
  requiredPermission: CookiePermission = "dashboard:access"
): Promise<AuthorizedUserRecord | null> {
  const cookieSession = await getSessionFromCookies(requiredPermission);
  if (!cookieSession) return null;

  try {
    const user = await findUserForPermissionCheck(cookieSession.userId);
    if (!user || user.status !== "active") return null;

    if ((user.sessionVersion & 0xffff) !== cookieSession.version) {
      return null;
    }

    const liveMask = getPermissionMaskForRole(user.role);
    if (!hasPermissionBit(liveMask, requiredPermission)) return null;

    return user;
  } catch {
    return null;
  }
}

/**
 * Full cookie-permission authorization guard for API Route Handlers.
 * Validates the HttpOnly cookie signature/expiry, embedded cookie permissions,
 * and live database user status & role permissions (never trusts raw userId alone).
 */
export async function authorizeCookieRequest(
  req: NextRequest | Request,
  requiredPermission: CookiePermission
): Promise<CookieAuthResult> {
  // 0) Enforce same-origin CSRF protection on cookie-authenticated mutations
  const csrfRejection = verifySameOriginRequest(req);
  if (csrfRejection) {
    return { authorized: false, response: csrfRejection };
  }

  // 1) Check encrypted cookie exists & is untampered
  const rawSession = getSessionFromRequest(req);
  if (!rawSession) {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, error: "غير مصرح، يرجى تسجيل الدخول أولاً", message: "Unauthorized" },
        { status: 401 }
      ),
    };
  }

  // 2) Check cookie permission bitmask covers requiredPermission
  if (!rawSession.hasPermission(requiredPermission)) {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, error: "صلاحيات الكوكيز غير كافية لهذا الإجراء", message: "Forbidden" },
        { status: 403 }
      ),
    };
  }

  // 3) Verify live user account status & role permissions from PostgreSQL
  try {
    const user = await findUserForPermissionCheck(rawSession.userId);

    if (!user) {
      const res = NextResponse.json(
        { success: false, error: "الحساب غير موجود", message: "User not found" },
        { status: 401 }
      );
      clearSessionCookies(res);
      return { authorized: false, response: res };
    }

    if (user.status !== "active") {
      const res = NextResponse.json(
        {
          success: false,
          error: `حسابك ${user.status === "banned" ? "محظور" : "معلق"}. لا تملك صلاحية الوصول.`,
          message: "Account disabled",
        },
        { status: 403 }
      );
      clearSessionCookies(res);
      return { authorized: false, response: res };
    }

    if ((user.sessionVersion & 0xffff) !== rawSession.version) {
      const res = NextResponse.json(
        {
          success: false,
          error: "انتهت صلاحية الجلسة، يرجى تسجيل الدخول مرة أخرى",
          message: "Session revoked",
        },
        { status: 401 }
      );
      clearSessionCookies(res);
      return { authorized: false, response: res };
    }

    const liveMask = getPermissionMaskForRole(user.role);
    if (!hasPermissionBit(liveMask, requiredPermission)) {
      return {
        authorized: false,
        response: NextResponse.json(
          { success: false, error: "لا تملك الصلاحية اللازمة لتنفيذ هذا الطلب", message: "Forbidden" },
          { status: 403 }
        ),
      };
    }

    return {
      authorized: true,
      user,
      permissionMask: liveMask,
    };
  } catch (error) {
    console.error("Cookie permission verification error:", error);
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, error: "تعذر التحقق من صلاحيات الجلسة", message: "Server error" },
        { status: 500 }
      ),
    };
  }
}
