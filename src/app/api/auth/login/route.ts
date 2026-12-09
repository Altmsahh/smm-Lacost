import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { setSessionCookie, getPermissionMaskForRole } from "@/lib/session";
import { loginSchema } from "@/lib/validators";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";
import { verifySameOriginRequest } from "@/lib/csrf";
import { getClientIp } from "@/lib/request-ip";

function hashOtpCode(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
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
    const ipLimit = checkRateLimit(`login:ip:${clientIp}`, {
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

    const idLimit = checkRateLimit(`login:id:${clientIp}:${identifier}`, {
      limit: 8,
      windowMs: 15 * 60 * 1000,
    });
    if (!idLimit.allowed) {
      return rateLimitExceededResponse(
        idLimit.retryAfterSeconds,
        "تم قفل المحاولات مؤقتاً لهذا الحساب، يرجى الانتظار ثم المحاولة مرة أخرى"
      );
    }

    // Find user by email OR username with auto-retry
    const user = await findUserWithRetry(identifier);

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "البريد الإلكتروني / اسم المستخدم أو كلمة المرور غير صحيحة",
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

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid email or password",
        },
        { status: 401 }
      );
    }

    // Two-Factor Email OTP step when enabled and email service is configured
    if (user.twoFactorEnabled && process.env.RESEND_API_KEY) {
      const submittedOtp =
        typeof body.twoFactorCode === "string" ? body.twoFactorCode.trim() : "";

      if (!submittedOtp) {
        const otp = String(crypto.randomInt(100000, 999999));
        await prisma.user.update({
          where: { id: user.id },
          data: {
            twoFactorCode: hashOtpCode(otp),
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

      const expectedHash = user.twoFactorCode || "";
      const actualHash = hashOtpCode(submittedOtp);
      const isExpired =
        !user.twoFactorExpiresAt || user.twoFactorExpiresAt.getTime() < Date.now();
      const matches =
        expectedHash.length === actualHash.length &&
        crypto.timingSafeEqual(
          Buffer.from(expectedHash, "hex"),
          Buffer.from(actualHash, "hex")
        );

      if (isExpired || !matches) {
        return NextResponse.json(
          {
            success: false,
            requires2FA: true,
            message: "رمز التحقق غير صحيح أو منتهي الصلاحية",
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

    // Set short opaque HttpOnly session cookie with encrypted permission bitmask
    setSessionCookie(response, user.id, getPermissionMaskForRole(user.role));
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

