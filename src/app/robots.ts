import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/login", "/register"],
      disallow: [
        "/home",
        "/new-order",
        "/services",
        "/orders",
        "/refunds",
        "/add-funds",
        "/tickets",
        "/notifications",
        "/account",
        "/terms",
        "/providers",
        "/dashboard",
        "/admin",
        "/admin/",
        "/api",
        "/api/",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
