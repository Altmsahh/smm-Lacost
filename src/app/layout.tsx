import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { Cairo } from "next/font/google";
import { QueryProvider, ThemeProvider, CurrencyProvider } from "@/providers";
import { rtlLocales, type Locale } from "@/i18n/config";
import { ToastContainer } from "react-toastify";
import WhatsAppSupport from "@/components/WhatsAppSupport";
import { PwaInstallProvider } from "@/components/pwa/PwaInstallProvider";
import { SITE_URL } from "@/lib/site-url";
import "react-toastify/dist/ReactToastify.css";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#00df82",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Smm Lacost",
  },
  title: {
    default: "Smm Lacost | أفضل سيرفر خدمات سوشيال ميديا",
    template: "%s | Smm Lacost",
  },
  description:
    "سيرفر Smm Lacost لخدمات وسائل التواصل الاجتماعي (تيك توك، فيسبوك، انستغرام، يوتيوب، تليجرام). أرخص الأسعار وتنفيذ فوري 24/7.",
  keywords: [
    "Smm Lacost",
    "SMM Lacost",
    "سيرفر لاكوست",
    "لاكوست",
    "خدمات سوشيال ميديا",
    "سيرفر تزويد متابعين",
    "social media marketing",
    "smm panel",
    "تزويد متابعين",
    "لايكات",
    "مشاهدات",
    "Instagram",
    "YouTube",
    "TikTok",
    "Telegram",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/logo-new.png", sizes: "512x512", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [
      { url: "/logo-new.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/logo-new.png",
  },
  openGraph: {
    title: "Smm Lacost | أفضل سيرفر خدمات سوشيال ميديا",
    description:
      "سيرفر Smm Lacost الأسرع والأفضل لخدمات وسائل التواصل الاجتماعي وتنفيذ فوري 24/7.",
    url: SITE_URL,
    siteName: "Smm Lacost",
    images: [
      {
        url: "/logo-new.png",
        width: 512,
        height: 512,
        alt: "Smm Lacost Logo",
      },
    ],
    locale: "ar_EG",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Smm Lacost | أفضل سيرفر خدمات سوشيال ميديا",
    description:
      "سيرفر Smm Lacost الأسرع والأفضل لخدمات وسائل التواصل الاجتماعي وتنفيذ فوري 24/7.",
    images: ["/logo-new.png"],
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const messages = await getMessages();
  const dir = rtlLocales.includes(locale as Locale) ? "rtl" : "ltr";

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning className={cairo.variable}>
      <body
        className={`${cairo.variable} min-h-screen bg-background font-sans antialiased`}
        style={{ fontFamily: 'var(--font-cairo), "Cairo", system-ui, sans-serif' }}
      >
        <NextIntlClientProvider messages={messages}>
          <ThemeProvider>
            <CurrencyProvider>
              <PwaInstallProvider>
                <ToastContainer />
                <QueryProvider>{children}</QueryProvider>
                <WhatsAppSupport />
              </PwaInstallProvider>
            </CurrencyProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
