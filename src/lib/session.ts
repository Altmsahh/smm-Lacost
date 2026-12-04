import crypto from "crypto";
import type { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "lacost_sid";
export const LEGACY_COOKIE_NAMES = ["auth_token", "token"];
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  process.env.JWT_SECRET ||
  "smm-lacost-super-secret-key-2026";

// 32-byte AES-256 key derived once from secret
const SESSION_KEY = crypto.createHash("sha256").update(SESSION_SECRET).digest();

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function encodePayload(userId: string, expSeconds: number): Buffer {
  const expBuf = Buffer.allocUnsafe(4);
  expBuf.writeUInt32BE(expSeconds >>> 0, 0);

  if (UUID_REGEX.test(userId)) {
    const uuidHex = userId.replace(/-/g, "");
    const uuidBuf = Buffer.from(uuidHex, "hex"); // 16 bytes
    return Buffer.concat([Buffer.from([0x01]), uuidBuf, expBuf]); // 21 bytes
  }

  const idBuf = Buffer.from(userId, "utf8");
  return Buffer.concat([Buffer.from([0x02]), expBuf, idBuf]);
}

function decodePayload(buf: Buffer): { userId: string; exp: number } | null {
  if (buf.length < 6) return null;
  const version = buf[0];

  if (version === 0x01) {
    if (buf.length !== 21) return null;
    const hex = buf.subarray(1, 17).toString("hex");
    const userId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
    const exp = buf.readUInt32BE(17);
    return { userId, exp };
  }

  if (version === 0x02) {
    const exp = buf.readUInt32BE(1);
    const userId = buf.subarray(5).toString("utf8");
    if (!userId) return null;
    return { userId, exp };
  }

  return null;
}

/**
 * Creates a compact, opaque AES-256-GCM encrypted session token containing ONLY userId and expiry.
 * No role, email, or readable JWT claims are exposed.
 */
export function createSessionToken(
  userId: string,
  ttlSeconds: number = SESSION_TTL_SECONDS
): string {
  const expSeconds = Math.floor(Date.now() / 1000) + ttlSeconds;
  const plain = encodePayload(userId, expSeconds);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", SESSION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();

  // 12B IV + encrypted + 16B GCM tag -> ~66 char base64url string
  return Buffer.concat([iv, encrypted, tag]).toString("base64url");
}

/**
 * Verifies and decrypts a compact session token. Returns { userId } or null.
 */
export function verifySessionToken(token: string): { userId: string } | null {
  try {
    if (!token || typeof token !== "string") return null;
    const raw = Buffer.from(token.trim(), "base64url");
    if (raw.length < 12 + 6 + 16) return null;

    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(raw.length - 16);
    const ciphertext = raw.subarray(12, raw.length - 16);

    const decipher = crypto.createDecipheriv("aes-256-gcm", SESSION_KEY, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

    const decoded = decodePayload(plain);
    if (!decoded) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (decoded.exp <= nowSec) return null;

    return { userId: decoded.userId };
  } catch {
    return null;
  }
}

/**
 * Extracts and verifies the session from an incoming NextRequest or Request.
 */
export function getSessionFromRequest(
  req: NextRequest | Request
): { userId: string } | null {
  let token: string | undefined;

  if ("cookies" in req && typeof req.cookies?.get === "function") {
    token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  }

  if (!token) {
    const cookieHeader = req.headers.get("cookie");
    if (cookieHeader) {
      const match = cookieHeader.match(
        new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]*)`)
      );
      if (match) {
        token = decodeURIComponent(match[1]);
      }
    }
  }

  if (!token) {
    const authHeader = req.headers.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.substring(7).trim();
    }
  }

  if (!token) return null;
  return verifySessionToken(token);
}

/**
 * Reads and verifies the session from Next.js server cookies().
 */
export async function getSessionFromCookies(): Promise<{ userId: string } | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/**
 * Sets the short HttpOnly session cookie and clears legacy JWT cookies.
 */
export function setSessionCookie(response: NextResponse, userId: string): string {
  const sessionToken = createSessionToken(userId);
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
