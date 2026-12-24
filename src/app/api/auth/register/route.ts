import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { setSessionCookie, getPermissionMaskForRole } from "@/lib/session";
import { registerSchema } from "@/lib/validators";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";
import { verifySameOriginRequest } from "@/lib/csrf";
import { getClientIp } from "@/lib/request-ip";

// Helper to check user existence with retry for Neon serverless wakeups
async function findExistingUserWithRetry(email: string, username: string, retries = 2) {
  try {
    return await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { username },
        ],
      },
    });
  } catch (err: any) {
    if (retries > 0) {
      await new Promise((r) => setTimeout(r, 1200));
      return findExistingUserWithRetry(email, username, retries - 1);
    }
    throw err;
  }
}

// Helper to create user with retry
async function createUserWithRetry(data: any, retries = 2) {
  try {
    return await prisma.user.create({
      data,
      select: {
        id: true,
        username: true,
        email: true,
        whatsapp: true,
        balance: true,
        status: true,
        createdAt: true,
      },
    });
  } catch (err: any) {
    if (retries > 0) {
      await new Promise((r) => setTimeout(r, 1200));
      return createUserWithRetry(data, retries - 1);
    }
    throw err;
  }
}

export async function POST(req: Request) {
  const csrfRejection = verifySameOriginRequest(req);
  if (csrfRejection) return csrfRejection;

  try {
    const clientIp = getClientIp(req) || "unknown";
    const regLimit = await checkRateLimit(`register:ip:${clientIp}`, {
      limit: 5,
      windowMs: 30 * 60 * 1000,
    });
    if (!regLimit.allowed) {
      return rateLimitExceededResponse(
        regLimit.retryAfterSeconds,
        "تم تجاوز عدد محاولات إنشاء الحسابات المسموحة، يرجى المحاولة لاحقاً"
      );
    }

    const body = await req.json();
    const validation = registerSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: validation.error.issues[0]?.message || "بيانات الإدخال غير صالحة",
          errors: validation.error.format(),
        },
        { status: 400 }
      );
    }

    const { username, email, whatsapp, password } = validation.data;
    const cleanUsername = username.toLowerCase().trim();
    const cleanEmail = email.toLowerCase().trim();
    const cleanWhatsapp = whatsapp ? whatsapp.replace(/[\s()-]/g, "").trim() : null;

    // Check if email or username already taken with auto-retry
    const existingUser = await findExistingUserWithRetry(cleanEmail, cleanUsername);

    if (existingUser) {
      const isEmail = existingUser.email.toLowerCase() === email.toLowerCase().trim();
      return NextResponse.json(
        {
          success: false,
          message: isEmail
            ? "البريد الإلكتروني مسجل بالفعل"
            : "اسم المستخدم مأخوذ بالفعل، يرجى اختيار اسم آخر",
        },
        { status: 409 }
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user in PostgreSQL with auto-retry
    const newUser = await createUserWithRetry({
      username: cleanUsername,
      email: cleanEmail,
      whatsapp: cleanWhatsapp || null,
      password: hashedPassword,
      balance: 0.0,
      role: "user",
      status: "active",
    });

    const response = NextResponse.json(
      {
        success: true,
        message: "Account created successfully",
        user: newUser,
        data: {
          user: newUser,
        },
      },
      { status: 201 }
    );

    // Set short opaque HttpOnly session cookie with encrypted permission bitmask
    setSessionCookie(response, newUser.id, getPermissionMaskForRole("user"));

    return response;
  } catch (error: unknown) {
    console.error("Registration error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "حدث خطأ أثناء إنشاء الحساب، يرجى المحاولة مرة أخرى",
      },
      { status: 500 }
    );
  }
}

