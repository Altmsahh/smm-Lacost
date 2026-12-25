import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import { setSessionCookie, getPermissionMaskForRole } from "@/lib/session";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";
import {
  accountPasswordSchema,
  accountPreferencesSchema,
  accountProfileSchema,
  accountTwoFactorSchema,
} from "@/lib/validators";
import { VALID_TIMEZONE_VALUES } from "@/lib/timezones";
import {
  generateUserApiKey,
  hashUserApiKey,
  isHashedUserApiKey,
  maskApiKey,
} from "@/lib/secret-crypto";

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "dashboard:access");
    if (!auth.authorized) {
      return auth.response;
    }

    const accountUser = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        id: true,
        username: true,
        email: true,
        apiKey: true,
        twoFactorEnabled: true,
        preferredLanguage: true,
        timezone: true,
      },
    });

    if (!accountUser) {
      return NextResponse.json({ error: "الحساب غير موجود" }, { status: 404 });
    }

    let apiKeyDisplay: string;
    let apiKeyHidden = false;
    if (!accountUser.apiKey) {
      const rawKey = generateUserApiKey();
      await prisma.user.update({
        where: { id: accountUser.id },
        data: { apiKey: hashUserApiKey(rawKey) },
      });
      apiKeyDisplay = rawKey;
    } else if (isHashedUserApiKey(accountUser.apiKey)) {
      apiKeyDisplay = maskApiKey(accountUser.apiKey);
      apiKeyHidden = true;
    } else {
      apiKeyDisplay = accountUser.apiKey;
    }

    return NextResponse.json({
      success: true,
      data: {
        id: accountUser.id,
        username: accountUser.username,
        email: accountUser.email,
        apiKey: apiKeyDisplay,
        apiKeyHidden,
        twoFactorEnabled: accountUser.twoFactorEnabled,
        preferredLanguage: accountUser.preferredLanguage,
        timezone: accountUser.timezone,
        emailDeliveryConfigured: Boolean(process.env.RESEND_API_KEY),
      },
    });
  } catch (error) {
    console.error("GET /api/account error:", error);
    return NextResponse.json({ error: "فشل جلب بيانات الحساب" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await authorizeCookieRequest(req, "dashboard:access");
    if (!auth.authorized) {
      return auth.response;
    }

    const body = await req.json();
    const action = typeof body?.action === "string" ? body.action : "";

    if (
      action === "change_password" ||
      action === "toggle_2fa" ||
      action === "update_profile"
    ) {
      const sensitiveLimit = await checkRateLimit(
        `account:sensitive:user:${auth.user.id}`,
        {
          limit: 10,
          windowMs: 15 * 60 * 1000,
        }
      );
      if (!sensitiveLimit.allowed) {
        return rateLimitExceededResponse(
          sensitiveLimit.retryAfterSeconds,
          "تم تجاوز عدد محاولات تعديل إعدادات الحساب الحساسة، يرجى الانتظار قليلاً ثم المحاولة مرة أخرى"
        );
      }
    }

    if (action === "update_profile") {
      const parsed = accountProfileSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "بيانات الحساب غير صالحة" },
          { status: 400 }
        );
      }

      const cleanUsername = parsed.data.username.toLowerCase().trim();
      const cleanEmail = parsed.data.email.toLowerCase().trim();

      const currentDbUser = await prisma.user.findUnique({
        where: { id: auth.user.id },
        select: { email: true, password: true },
      });
      if (!currentDbUser) {
        return NextResponse.json({ error: "الحساب غير موجود" }, { status: 404 });
      }

      const isChangingEmail = cleanEmail !== currentDbUser.email.toLowerCase();
      if (isChangingEmail) {
        const providedPassword = parsed.data.currentPassword || "";
        if (!providedPassword) {
          return NextResponse.json(
            { error: "يرجى إدخال كلمة المرور الحالية لتأكيد تغيير البريد الإلكتروني" },
            { status: 400 }
          );
        }
        const validPassword = await bcrypt.compare(
          providedPassword,
          currentDbUser.password
        );
        if (!validPassword) {
          return NextResponse.json(
            { error: "كلمة المرور الحالية غير صحيحة" },
            { status: 400 }
          );
        }
      }

      const conflict = await prisma.user.findFirst({
        where: {
          id: { not: auth.user.id },
          OR: [{ username: cleanUsername }, { email: cleanEmail }],
        },
        select: { id: true, username: true, email: true },
      });

      if (conflict) {
        return NextResponse.json(
          {
            error:
              conflict.email.toLowerCase() === cleanEmail
                ? "البريد الإلكتروني مستخدم لحساب آخر"
                : "اسم المستخدم مأخوذ بالفعل، يرجى اختيار اسم آخر",
          },
          { status: 409 }
        );
      }

      const updated = await prisma.user.update({
        where: { id: auth.user.id },
        data: { username: cleanUsername, email: cleanEmail },
        select: { id: true, username: true, email: true, balance: true, status: true, createdAt: true },
      });

      return NextResponse.json({
        success: true,
        message: "تم تحديث بيانات الحساب بنجاح",
        data: updated,
      });
    }

    if (action === "change_password") {
      const parsed = accountPasswordSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "بيانات كلمة المرور غير صالحة" },
          { status: 400 }
        );
      }

      const dbUser = await prisma.user.findUnique({
        where: { id: auth.user.id },
        select: { password: true },
      });
      if (!dbUser) {
        return NextResponse.json({ error: "الحساب غير موجود" }, { status: 404 });
      }

      const validCurrent = await bcrypt.compare(
        parsed.data.currentPassword,
        dbUser.password
      );
      if (!validCurrent) {
        return NextResponse.json(
          { error: "كلمة المرور الحالية غير صحيحة" },
          { status: 400 }
        );
      }

      const hashedPassword = await bcrypt.hash(parsed.data.newPassword, 12);
      const updatedUser = await prisma.user.update({
        where: { id: auth.user.id },
        data: {
          password: hashedPassword,
          sessionVersion: { increment: 1 },
        },
        select: { id: true, role: true, sessionVersion: true },
      });

      const response = NextResponse.json({
        success: true,
        message: "تم تغيير كلمة المرور بنجاح وتسجيل الخروج من الجلسات الأخرى",
      });

      // Re-issue a fresh cookie for the current device with the new sessionVersion
      setSessionCookie(
        response,
        updatedUser.id,
        getPermissionMaskForRole(updatedUser.role),
        updatedUser.sessionVersion
      );

      return response;
    }

    if (action === "toggle_2fa") {
      const parsed = accountTwoFactorSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "طلب غير صالح للمصادقة الثنائية" },
          { status: 400 }
        );
      }

      if (parsed.data.enabled && !process.env.RESEND_API_KEY) {
        return NextResponse.json(
          {
            error:
              "لا يمكن تفعيل المصادقة الثنائية حالياً لأن خدمة إرسال البريد الإلكتروني غير مفعّلة على الخادم",
          },
          { status: 503 }
        );
      }

      if (!parsed.data.enabled) {
        const providedPassword = parsed.data.currentPassword || "";
        if (!providedPassword) {
          return NextResponse.json(
            { error: "يرجى إدخال كلمة المرور الحالية لإيقاف المصادقة الثنائية" },
            { status: 400 }
          );
        }
        const dbUser = await prisma.user.findUnique({
          where: { id: auth.user.id },
          select: { password: true },
        });
        if (!dbUser) {
          return NextResponse.json({ error: "الحساب غير موجود" }, { status: 404 });
        }
        const validPassword = await bcrypt.compare(
          providedPassword,
          dbUser.password
        );
        if (!validPassword) {
          return NextResponse.json(
            { error: "كلمة المرور الحالية غير صحيحة" },
            { status: 400 }
          );
        }
      }

      const updated = await prisma.user.update({
        where: { id: auth.user.id },
        data: {
          twoFactorEnabled: parsed.data.enabled,
          twoFactorCode: null,
          twoFactorExpiresAt: null,
        },
        select: { twoFactorEnabled: true },
      });

      return NextResponse.json({
        success: true,
        twoFactorEnabled: updated.twoFactorEnabled,
        message: updated.twoFactorEnabled
          ? "تم تفعيل المصادقة الثنائية عبر البريد الإلكتروني"
          : "تم إيقاف المصادقة الثنائية",
      });
    }

    if (action === "update_preferences") {
      const parsed = accountPreferencesSchema.safeParse(body);
      if (!parsed.success || !VALID_TIMEZONE_VALUES.has(parsed.data.timezone)) {
        return NextResponse.json(
          { error: "اللغة أو المنطقة الزمنية المختارة غير صالحة" },
          { status: 400 }
        );
      }

      const updated = await prisma.user.update({
        where: { id: auth.user.id },
        data: {
          preferredLanguage: parsed.data.preferredLanguage,
          timezone: parsed.data.timezone,
        },
        select: { preferredLanguage: true, timezone: true },
      });

      const response = NextResponse.json({
        success: true,
        message: "تم حفظ إعدادات اللغة والمنطقة الزمنية",
        data: updated,
      });

      response.cookies.set("NEXT_LOCALE", parsed.data.preferredLanguage, {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });

      return response;
    }

    return NextResponse.json({ error: "عملية غير مدعومة" }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/account error:", error);
    return NextResponse.json({ error: "فشل حفظ التغييرات" }, { status: 500 });
  }
}
