import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/server-session";
import LandingPage from "@/components/LandingPage";
import { SITE_URL } from "@/lib/site-url";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "Smm Lacost",
      alternateName: ["SMM Lacost", "سيرفر لاكوست"],
      url: SITE_URL,
      logo: `${SITE_URL}/logo-new.png`,
    },
    {
      "@type": "WebSite",
      name: "Smm Lacost",
      alternateName: ["SMM Lacost", "سيرفر لاكوست"],
      url: SITE_URL,
      inLanguage: "ar",
      description:
        "سيرفر Smm Lacost لخدمات وسائل التواصل الاجتماعي (تيك توك، فيسبوك، انستغرام، يوتيوب، تليجرام). أرخص الأسعار وتنفيذ فوري 24/7.",
    },
  ],
};

export default async function RootPage() {
  const session = await getSessionFromCookies("dashboard:access");

  if (session?.userId) {
    redirect(session.hasPermission("admin:manage") ? "/admin" : "/home");
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <LandingPage />
    </>
  );
}
