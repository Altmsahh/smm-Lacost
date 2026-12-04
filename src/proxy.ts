import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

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
    // المستخدم المسجل: توجيه الصفحات الرئيسية أو الدخول/التسجيل إلى /home
    if (
      pathname === "/" ||
      pathname === "/login" ||
      pathname === "/register" ||
      pathname === "/signup"
    ) {
      return NextResponse.redirect(new URL("/home", request.url));
    }

    return NextResponse.next();
  }

  // المستخدم غير المسجل:
  // 1) الدخول لرابط السيرفر الأساسي (/) يوجه مباشرة لصفحة تسجيل الدخول (التي تتيح أيضاً إنشاء حساب)
  if (pathname === "/") {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // 2) توجيه /signup إلى /register
  if (pathname === "/signup") {
    return NextResponse.redirect(new URL("/register", request.url));
  }

  // 3) السماح بصفحتي تسجيل الدخول وإنشاء الحساب فقط
  if (pathname === "/login" || pathname === "/register") {
    return NextResponse.next();
  }

  // 4) أي مسار آخر (/home أو أي صفحة أخرى) يُظهر صفحة الخطأ 404 المصممة للسيرفر
  return NextResponse.rewrite(new URL("/__not_found_404__", request.url), {
    status: 404,
  });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|css|js|woff|woff2|ttf|map|json|txt|xml)).*)",
  ],
};
