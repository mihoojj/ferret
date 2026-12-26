import type { MetadataRoute } from "next";

const SITE_URL = process.env.FERRET_SITE_URL || "https://ferret-nine.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
