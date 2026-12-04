import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

const PROTECTED_ROUTES = [
  "/home",
  "/new-order",
  "/services",
  "/orders",
  "/refunds",
  "/add-funds",
  "/providers",
  "/api",
  "/terms",
  "/dashboard",
];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // السماح بمرور جميع نقاط نهاية الـ API الداخلية (مثل /api/auth/* و /api/v2)
  // بينما المسار الدقيق /api يُعامل كصفحة توثيق API محمية داخل الداشبورد
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // التحقق من السيشن القصير المشفر من الكوكيز
  const rawSession = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const isAuthenticated = Boolean(rawSession && verifySessionToken(rawSession));

  if (isAuthenticated) {
    // المستخدم المسجل: توجيه الصفحة الرئيسية وصفحات الدخول/التسجيل إلى لوحة التحكم /home
    if (
      pathname === "/" ||
      pathname === "/login" ||
      pathname === "/register" ||
      pathname === "/signup" ||
      pathname === "/dashboard"
    ) {
      return NextResponse.redirect(new URL("/home", request.url));
    }

    return NextResponse.next();
  }

  // المستخدم غير المسجل:
  // 1) السماح بصفحة السيرفر الرئيسية (/) وصفحتي تسجيل الدخول وإنشاء الحساب فقط
  if (pathname === "/" || pathname === "/login" || pathname === "/register") {
    return NextResponse.next();
  }

  // 2) توجيه /signup إلى /register
  if (pathname === "/signup") {
    return NextResponse.redirect(new URL("/register", request.url));
  }

  // 3) عند محاولة فتح /home أو أي صفحة داخلية بدون تسجيل دخول، توجيهه مباشرة للصفحة الرئيسية (تسجيل الدخول وإنشاء حساب)
  if (isProtectedPath(pathname)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // 4) أي مسار آخر غير موجود يمر إلى صفحة 404 المخصصة للسيرفر (not-found.tsx)
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|css|js|woff|woff2|ttf|map|json|txt|xml)).*)",
  ],
};
