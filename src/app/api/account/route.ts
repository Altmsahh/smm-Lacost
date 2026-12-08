import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { authorizeCookieRequest } from "@/lib/server-session";
import {
  accountPasswordSchema,
  accountPreferencesSchema,
  accountProfileSchema,
  accountTwoFactorSchema,
} from "@/lib/validators";
import { VALID_TIMEZONE_VALUES } from "@/lib/timezones";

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

    let apiKey = accountUser.apiKey;
    if (!apiKey) {
      apiKey = crypto.randomBytes(16).toString("hex");
      await prisma.user.update({
        where: { id: accountUser.id },
        data: { apiKey },
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        id: accountUser.id,
        username: accountUser.username,
        email: accountUser.email,
        apiKey,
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

      const hashedPassword = await bcrypt.hash(parsed.data.newPassword, 10);
      await prisma.user.update({
        where: { id: auth.user.id },
        data: { password: hashedPassword },
      });

      return NextResponse.json({
        success: true,
        message: "تم تغيير كلمة المرور بنجاح",
      });
    }

    if (action === "toggle_2fa") {
      const parsed = accountTwoFactorSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "طلب غير صالح للمصادقة الثنائية" },
          { status: 400 }
        );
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
