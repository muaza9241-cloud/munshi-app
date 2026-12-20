import type { MetadataRoute } from "next";

function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://munshi-app.vercel.app";
  return /^https?:\/\//i.test(raw)
    ? raw.replace(/\/+$/, "")
    : "https://munshi-app.vercel.app";
}

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/app",
          "/customers",
          "/sales",
          "/stock",
          "/purchases",
          "/reports",
          "/closing",
          "/settings",
          "/onboarding",
          "/api",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
