import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { setSessionCookie, getPermissionMaskForRole } from "@/lib/session";
import { loginSchema } from "@/lib/validators";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";
import { verifySameOriginRequest } from "@/lib/csrf";
import { getClientIp } from "@/lib/request-ip";

const INVALID_CREDENTIALS_MESSAGE =
  "البريد الإلكتروني / اسم المستخدم أو كلمة المرور غير صحيحة";

// Valid 12-round bcrypt hash used when user does not exist to prevent timing-based user enumeration
const DUMMY_BCRYPT_HASH =
  "$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW";

function getOtpHmacSecret(): string {
  const secret = process.env.SESSION_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET or JWT_SECRET must be configured for 2FA OTP hashing");
    }
    return "dev-only-otp-hmac-secret";
  }
  return secret;
}

function hashOtpCode(userId: string, code: string): string {
  return crypto
    .createHmac("sha256", getOtpHmacSecret())
    .update(`${userId}:${code}`)
    .digest("hex");
}

async function sendTwoFactorEmail(toEmail: string, code: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  const from = process.env.RESEND_FROM_EMAIL || "Smm Lacost <onboarding@resend.dev>";

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [toEmail],
      subject: "Smm Lacost - رمز التحقق (المصادقة الثنائية)",
      html: `<div dir="rtl" style="font-family:Arial,sans-serif;padding:20px;background:#09090b;color:#fff;border-radius:12px;">
        <h2 style="color:#00df82;margin:0 0 12px;">Smm Lacost</h2>
        <p style="margin:0 0 12px;">رمز التحقق الخاص بتسجيل الدخول لحسابك هو:</p>
        <div style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#00df82;padding:12px 16px;background:#18181b;border-radius:8px;display:inline-block;">${code}</div>
        <p style="margin:12px 0 0;color:#a1a1aa;font-size:12px;">صلاحية الرمز 10 دقائق فقط. لا تشارك هذا الرمز مع أي شخص.</p>
      </div>`,
    }),
  });

  if (!res.ok) {
    throw new Error(`Email send failed with status ${res.status}`);
  }
}

// Helper to retry database queries if Neon serverless DB is waking up
async function findUserWithRetry(identifier: string, retries = 2) {
  try {
    return await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { username: identifier },
        ],
      },
    });
  } catch (err: any) {
    if (retries > 0) {
      await new Promise((r) => setTimeout(r, 1200));
      return findUserWithRetry(identifier, retries - 1);
    }
    throw err;
  }
}

export async function POST(req: Request) {
  const csrfRejection = verifySameOriginRequest(req);
  if (csrfRejection) return csrfRejection;

  try {
    const clientIp = getClientIp(req) || "unknown";
    const ipLimit = await checkRateLimit(`login:ip:${clientIp}`, {
      limit: 15,
      windowMs: 15 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      return rateLimitExceededResponse(
        ipLimit.retryAfterSeconds,
        "تم تجاوز عدد محاولات تسجيل الدخول، يرجى الانتظار قليلاً ثم المحاولة مرة أخرى"
      );
    }

    const body = await req.json();
    const rawIdentifier = (body.email || body.username || "").trim();
    const rawPassword = body.password || "";

    const validation = loginSchema.safeParse({
      email: rawIdentifier,
      password: rawPassword,
    });

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            validation.error.issues[0]?.message ||
            "يرجى إدخال اسم المستخدم أو البريد الإلكتروني وكلمة المرور بشكل صحيح",
        },
        { status: 400 }
      );
    }

    const identifier = validation.data.email.toLowerCase();
    const password = validation.data.password;

    const idLimit = await checkRateLimit(`login:id:${clientIp}:${identifier}`, {
      limit: 8,
      windowMs: 15 * 60 * 1000,
    });
    if (!idLimit.allowed) {
      return rateLimitExceededResponse(
        idLimit.retryAfterSeconds,
        "تم قفل المحاولات مؤقتاً لهذا الحساب، يرجى الانتظار ثم المحاولة مرة أخرى"
      );
    }

    // IP-independent account lockout (prevents distributed / spoofed-IP brute force)
    const accountLimit = await checkRateLimit(`login:account:${identifier}`, {
      limit: 15,
      windowMs: 15 * 60 * 1000,
    });
    if (!accountLimit.allowed) {
      return rateLimitExceededResponse(
        accountLimit.retryAfterSeconds,
        "تم قفل المحاولات مؤقتاً لهذا الحساب بسبب كثرة المحاولات، يرجى الانتظار ثم المحاولة مرة أخرى"
      );
    }

    // Find user by email OR username with auto-retry
    const user = await findUserWithRetry(identifier);

    // Always run bcrypt.compare (using a dummy hash when user is missing) BEFORE
    // checking account status to prevent user enumeration & timing side-channels.
    const isPasswordValid = await bcrypt.compare(
      password,
      user ? user.password : DUMMY_BCRYPT_HASH
    );

    if (!user || !isPasswordValid) {
      return NextResponse.json(
        {
          success: false,
          message: INVALID_CREDENTIALS_MESSAGE,
        },
        { status: 401 }
      );
    }

    if (user.status === "banned" || user.status === "suspended") {
      return NextResponse.json(
        {
          success: false,
          message: `حسابك ${user.status === "banned" ? "محظور" : "معلق"}. يرجى التواصل مع الدعم.`,
        },
        { status: 403 }
      );
    }

    // Two-Factor Email OTP step (Fail-Closed: never bypass when enabled)
    if (user.twoFactorEnabled) {
      if (!process.env.RESEND_API_KEY) {
        return NextResponse.json(
          {
            success: false,
            message:
              "خدمة إرسال رموز التحقق غير مفعّلة حالياً على الخادم. لا يمكن إكمال تسجيل الدخول للحسابات المحمية بالمصادقة الثنائية.",
          },
          { status: 503 }
        );
      }

      const submittedOtp =
        typeof body.twoFactorCode === "string" ? body.twoFactorCode.trim() : "";

      if (!submittedOtp) {
        const otp = String(crypto.randomInt(100000, 1000000));
        await prisma.user.update({
          where: { id: user.id },
          data: {
            twoFactorCode: hashOtpCode(user.id, otp),
            twoFactorExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
          },
        });
        await sendTwoFactorEmail(user.email, otp);

        return NextResponse.json({
          success: true,
          requires2FA: true,
          message: "تم إرسال رمز التحقق إلى بريدك الإلكتروني",
        });
      }

      const otpLimit = await checkRateLimit(`login:otp:${user.id}`, {
        limit: 5,
        windowMs: 10 * 60 * 1000,
      });
      if (!otpLimit.allowed) {
        await prisma.user.update({
          where: { id: user.id },
          data: { twoFactorCode: null, twoFactorExpiresAt: null },
        });
        return rateLimitExceededResponse(
          otpLimit.retryAfterSeconds,
          "تم إبطال رمز التحقق بعد تجاوز عدد المحاولات الخاطئة، يرجى طلب رمز جديد لاحقاً"
        );
      }

      const expectedHash = user.twoFactorCode || "";
      const actualHash = hashOtpCode(user.id, submittedOtp);
      const isExpired =
        !user.twoFactorExpiresAt || user.twoFactorExpiresAt.getTime() < Date.now();
      const matches =
        expectedHash.length === actualHash.length &&
        crypto.timingSafeEqual(
          Buffer.from(expectedHash, "hex"),
          Buffer.from(actualHash, "hex")
        );

      if (isExpired || !matches) {
        // Invalidate the OTP immediately once the 5th failed attempt is used or if expired
        if (isExpired || otpLimit.remaining === 0) {
          await prisma.user.update({
            where: { id: user.id },
            data: { twoFactorCode: null, twoFactorExpiresAt: null },
          });
        }
        return NextResponse.json(
          {
            success: false,
            requires2FA: true,
            message:
              otpLimit.remaining === 0
                ? "تم إبطال رمز التحقق بعد 5 محاولات خاطئة، يرجى إعادة تسجيل الدخول لطلب رمز جديد"
                : "رمز التحقق غير صحيح أو منتهي الصلاحية",
          },
          { status: 401 }
        );
      }

      await prisma.user.update({
        where: { id: user.id },
        data: { twoFactorCode: null, twoFactorExpiresAt: null },
      });
    }

    const userData = {
      id: user.id,
      username: user.username,
      email: user.email,
      balance: user.balance,
      status: user.status,
      createdAt: user.createdAt,
    };

    const isAdmin = user.role === "admin";
    const response = NextResponse.json(
      {
        success: true,
        message: "Login successful",
        redirectTo: isAdmin ? "/admin" : "/home",
        user: userData,
        data: {
          user: userData,
          redirectTo: isAdmin ? "/admin" : "/home",
        },
      },
      { status: 200 }
    );

    // Set short opaque HttpOnly session cookie with encrypted permission bitmask & sessionVersion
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
  } catch (error: unknown) {
    console.error("Login error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "حدث خطأ أثناء تسجيل الدخول، يرجى المحاولة مرة أخرى",
      },
      { status: 500 }
    );
  }
}

