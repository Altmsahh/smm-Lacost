import crypto from "crypto";
import type { NextRequest, NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "lacost_sid";
export const LEGACY_COOKIE_NAMES = ["auth_token", "token"];
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

const MIN_PRODUCTION_SECRET_LENGTH = 32;
const DISALLOWED_WEAK_SECRET_PREFIXES = [
  "smm-lacost-super-secret",
  "dev-only-",
  "replace-with-",
  "your-secure-",
];

function isWeakSecret(secret: string): boolean {
  if (secret.length < MIN_PRODUCTION_SECRET_LENGTH) return true;
  const lower = secret.toLowerCase();
  return DISALLOWED_WEAK_SECRET_PREFIXES.some((prefix) =>
    lower.startsWith(prefix)
  );
}

const globalForSession = globalThis as unknown as {
  ephemeralDevSessionKey?: Buffer;
};

function getSessionKey(): Buffer {
  const configuredSecret =
    process.env.SESSION_SECRET?.trim() || process.env.JWT_SECRET?.trim();
  const isRuntimeProduction =
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build";

  if (configuredSecret) {
    if (isRuntimeProduction && isWeakSecret(configuredSecret)) {
      throw new Error(
        "SESSION_SECRET / JWT_SECRET is too weak; must be at least 32 random characters"
      );
    }
    return crypto.createHash("sha256").update(configuredSecret).digest();
  }

  if (isRuntimeProduction) {
    throw new Error("Missing SESSION_SECRET or JWT_SECRET environment variable");
  }

  if (!globalForSession.ephemeralDevSessionKey) {
    globalForSession.ephemeralDevSessionKey = crypto.randomBytes(32);
  }
  return globalForSession.ephemeralDevSessionKey;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ── Cookie Permission Flags (Bitmask) ──
export const PERMISSION_BITS = {
  "dashboard:access": 1 << 0,
  "orders:manage": 1 << 1,
  "funds:manage": 1 << 2,
  "api:manage": 1 << 3,
  "providers:manage": 1 << 4,
  "admin:manage": 1 << 5,
} as const;

export type CookiePermission = keyof typeof PERMISSION_BITS;

export const USER_DEFAULT_MASK =
  PERMISSION_BITS["dashboard:access"] |
  PERMISSION_BITS["orders:manage"] |
  PERMISSION_BITS["funds:manage"] |
  PERMISSION_BITS["api:manage"];

export const ADMIN_MASK =
  USER_DEFAULT_MASK |
  PERMISSION_BITS["providers:manage"] |
  PERMISSION_BITS["admin:manage"];

export function getPermissionMaskForRole(role?: string | null): number {
  return role === "admin" ? ADMIN_MASK : USER_DEFAULT_MASK;
}

export function hasPermissionBit(
  mask: number,
  required?: CookiePermission
): boolean {
  if (!required) return mask > 0;
  const bit = PERMISSION_BITS[required];
  return (mask & bit) === bit;
}

export interface VerifiedCookieSession {
  userId: string;
  permissionMask: number;
  version: number;
  hasPermission: (perm: CookiePermission) => boolean;
}

function encodePayload(
  userId: string,
  permissionMask: number,
  expSeconds: number,
  sessionVersion: number
): Buffer {
  const metaBuf = Buffer.allocUnsafe(8);
  metaBuf.writeUInt16BE(permissionMask & 0xffff, 0);
  metaBuf.writeUInt32BE(expSeconds >>> 0, 2);
  metaBuf.writeUInt16BE(sessionVersion & 0xffff, 6);

  if (UUID_REGEX.test(userId)) {
    const uuidHex = userId.replace(/-/g, "");
    const uuidBuf = Buffer.from(uuidHex, "hex"); // 16 bytes
    return Buffer.concat([Buffer.from([0x05]), uuidBuf, metaBuf]); // 25 bytes
  }

  const idBuf = Buffer.from(userId, "utf8");
  return Buffer.concat([Buffer.from([0x06]), metaBuf, idBuf]);
}

function decodePayload(
  buf: Buffer
): { userId: string; permissionMask: number; exp: number; version: number } | null {
  if (buf.length < 10) return null;
  const format = buf[0];

  if (format === 0x05) {
    if (buf.length !== 25) return null;
    const hex = buf.subarray(1, 17).toString("hex");
    const userId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
    const permissionMask = buf.readUInt16BE(17);
    const exp = buf.readUInt32BE(19);
    const version = buf.readUInt16BE(23);
    return { userId, permissionMask, exp, version };
  }

  if (format === 0x06) {
    const permissionMask = buf.readUInt16BE(1);
    const exp = buf.readUInt32BE(3);
    const version = buf.readUInt16BE(7);
    const userId = buf.subarray(9).toString("utf8");
    if (!userId) return null;
    return { userId, permissionMask, exp, version };
  }

  return null;
}

/**
 * Creates a compact, opaque AES-256-GCM encrypted session cookie containing
 * userId, permission bitmask, expiry, and sessionVersion (no plain role/email/JWT claims).
 */
export function createSessionToken(
  userId: string,
  permissionMask: number = USER_DEFAULT_MASK,
  sessionVersion: number = 1,
  ttlSeconds: number = SESSION_TTL_SECONDS
): string {
  const expSeconds = Math.floor(Date.now() / 1000) + ttlSeconds;
  const plain = encodePayload(userId, permissionMask, expSeconds, sessionVersion);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getSessionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();

  // 12B IV + 25B encrypted + 16B GCM tag = 53 bytes (~71 base64url chars)
  return Buffer.concat([iv, encrypted, tag]).toString("base64url");
}

/**
 * Verifies and decrypts the session cookie, and optionally validates a required permission.
 */
export function verifySessionToken(
  token: string,
  requiredPermission?: CookiePermission
): VerifiedCookieSession | null {
  try {
    if (!token || typeof token !== "string") return null;
    const raw = Buffer.from(token.trim(), "base64url");
    if (raw.length < 12 + 10 + 16) return null;

    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(raw.length - 16);
    const ciphertext = raw.subarray(12, raw.length - 16);

    const decipher = crypto.createDecipheriv("aes-256-gcm", getSessionKey(), iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

    const decoded = decodePayload(plain);
    if (!decoded) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (decoded.exp <= nowSec) return null;

    if (!hasPermissionBit(decoded.permissionMask, requiredPermission)) {
      return null;
    }

    return {
      userId: decoded.userId,
      permissionMask: decoded.permissionMask,
      version: decoded.version,
      hasPermission: (perm: CookiePermission) =>
        hasPermissionBit(decoded.permissionMask, perm),
    };
  } catch {
    return null;
  }
}

/**
 * Extracts raw session cookie value from NextRequest or Request.
 */
export function extractSessionCookie(req: NextRequest | Request): string | null {
  if ("cookies" in req && typeof req.cookies?.get === "function") {
    const cookieVal = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (cookieVal) return cookieVal;
  }

  const cookieHeader = req.headers.get("cookie");
  if (cookieHeader) {
    const match = cookieHeader.match(
      new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]*)`)
    );
    if (match?.[1]) {
      return decodeURIComponent(match[1]);
    }
  }

  return null;
}

/**
 * Verifies the session cookie on an incoming request and checks required permission.
 */
export function getSessionFromRequest(
  req: NextRequest | Request,
  requiredPermission?: CookiePermission
): VerifiedCookieSession | null {
  const token = extractSessionCookie(req);
  if (!token) return null;
  return verifySessionToken(token, requiredPermission);
}

/**
 * Sets the short HttpOnly session cookie with encrypted permission bitmask.
 */
export function setSessionCookie(
  response: NextResponse,
  userId: string,
  permissionMask: number = USER_DEFAULT_MASK,
  sessionVersion: number = 1
): string {
  const sessionToken = createSessionToken(userId, permissionMask, sessionVersion);
  response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_SECONDS,
    path: "/",
    sameSite: "lax",
  });

  // Remove any legacy JWT cookies
  for (const name of LEGACY_COOKIE_NAMES) {
    response.cookies.set(name, "", {
      httpOnly: false,
      maxAge: 0,
      path: "/",
      sameSite: "lax",
    });
  }

  return sessionToken;
}

/**
 * Clears all session and legacy auth cookies.
 */
export function clearSessionCookies(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
    path: "/",
    sameSite: "lax",
  });

  for (const name of LEGACY_COOKIE_NAMES) {
    response.cookies.set(name, "", {
      httpOnly: false,
      maxAge: 0,
      path: "/",
      sameSite: "lax",
    });
  }
}
