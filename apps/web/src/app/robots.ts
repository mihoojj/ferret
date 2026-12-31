import type { MetadataRoute } from "next";

const SITE_URL = process.env.FERRET_SITE_URL || "https://ferretai.top";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: [
          "GPTBot",
          "ChatGPT-User",
          "CCBot",
          "Bytespider",
          "ClaudeBot",
          "anthropic-ai",
          "Amazonbot",
          "AhrefsBot",
          "SemrushBot",
          "MJ12bot",
          "DotBot",
          "DataForSeoBot",
          "Scrapy",
          "PetalBot",
        ],
        disallow: "/",
      },
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/go", "/price/*/quotes"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
