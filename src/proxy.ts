import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // السماح بمرور جميع نقاط نهاية الـ API الداخلية وملفات الـ PWA العامة بدون حجب
  // بينما المسار الدقيق /api يُعامل كصفحة محمية تتطلب تسجيل الدخول
  if (
    pathname.startsWith("/api/") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/manifest.json" ||
    pathname === "/sw.js" ||
    pathname === "/sitemap.xml" ||
    pathname === "/robots.txt" ||
    /^\/google[a-z0-9]+\.html$/i.test(pathname)
  ) {
    return NextResponse.next();
  }

  // التحقق من صلاحيات الكوكيز المشفرة
  const rawSession = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = rawSession
    ? verifySessionToken(rawSession, "dashboard:access")
    : null;
  const isAuthenticated = Boolean(session);
  const isAdmin = Boolean(session && session.hasPermission("admin:manage"));

  // حماية مسارات الأدمن والمزودين (/admin و /providers): متاحة فقط لمن يملك صلاحية admin:manage في الكوكي
  if (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/providers" ||
    pathname.startsWith("/providers/")
  ) {
    if (!isAdmin) {
      return NextResponse.rewrite(new URL("/__not_found_404__", request.url), {
        status: 404,
      });
    }
    return NextResponse.next();
  }

  if (isAuthenticated) {
    // المستخدم المسجل: توجيه الصفحة الرئيسية وصفحات الدخول/التسجيل إلى لوحة التحكم المناسبة لصلاحيته
    if (
      pathname === "/" ||
      pathname === "/login" ||
      pathname === "/register" ||
      pathname === "/signup" ||
      pathname === "/dashboard"
    ) {
      return NextResponse.redirect(
        new URL(isAdmin ? "/admin" : "/home", request.url)
      );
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
    "/((?!_next/static|_next/image|favicon.ico|manifest\\.webmanifest|sw\\.js|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|css|js|woff|woff2|ttf|map|json|txt|xml|html|webmanifest)).*)",
  ],
};
