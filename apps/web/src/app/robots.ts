import type { MetadataRoute } from "next";

import { SITE_URL as siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/diagnostic",
          "/recursos",
          "/solucoes",
          "/demonstracao",
          "/ia-responsavel",
        ],
        disallow: [
          "/login",
          "/dashboard",
          "/tickets",
          "/machines",
          "/analyze",
          "/service-orders",
          "/settings",
          "/access-control",
          "/alerts",
          "/contracts",
          "/health-checks",
          "/history",
          "/maintenance",
          "/metrics",
          "/notifications",
          "/playbooks",
          "/strategic-moats",
          "/api/",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
