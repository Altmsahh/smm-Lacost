import { NextRequest, NextResponse } from "next/server";
import { locales, type Locale } from "@/i18n/config";
import { REGEX } from "@/lib/validators";
import { verifySameOriginRequest } from "@/lib/csrf";

export async function POST(request: NextRequest) {
  const csrfRejection = verifySameOriginRequest(request);
  if (csrfRejection) return csrfRejection;

  try {
    const { locale } = await request.json();
    const cleanLocale = typeof locale === "string" ? locale.trim() : "";

    if (!REGEX.LOCALE.test(cleanLocale) || !locales.includes(cleanLocale as Locale)) {
      return NextResponse.json({ error: "Invalid locale" }, { status: 400 });
    }

    const response = NextResponse.json({ success: true, locale: cleanLocale });
    response.cookies.set("NEXT_LOCALE", cleanLocale, {
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
    });

    return response;
  } catch (error) {
    console.error("POST /api/locale error:", error);
    return NextResponse.json({ error: "Failed to set locale" }, { status: 500 });
  }
}

