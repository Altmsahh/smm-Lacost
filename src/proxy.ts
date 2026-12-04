import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // السماح بمرور جميع نقاط نهاية الـ API الداخلية (مثل /api/auth/* و /api/v2)
  // بينما المسار الدقيق /api يُعامل كصفحة محمية تتطلب تسجيل الدخول
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // التحقق من صلاحيات الكوكيز المشفرة (تتحقق من التوكن وصلاحية dashboard:access)
  const rawSession = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = rawSession
    ? verifySessionToken(rawSession, "dashboard:access")
    : null;
  const isAuthenticated = Boolean(session);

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

  // 3) أي مسار آخر يكتبه المستخدم قبل تسجيل الدخول أو إنشاء الحساب يُظهر صفحة الخطأ 404 المصممة للسيرفر
  return NextResponse.rewrite(new URL("/__not_found_404__", request.url), {
    status: 404,
  });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|css|js|woff|woff2|ttf|map|json|txt|xml)).*)",
  ],
};
