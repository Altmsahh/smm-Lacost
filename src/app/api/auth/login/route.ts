import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { setSessionCookie, getPermissionMaskForRole } from "@/lib/session";
import { loginSchema } from "@/lib/validators";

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
  try {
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

    return response;
  } catch (error: any) {
    console.error("Login error:", error);
    const msg = error?.message || "حدث خطأ أثناء تسجيل الدخول";
    return NextResponse.json(
      {
        success: false,
        message: msg,
      },
      { status: 500 }
    );
  }
}

