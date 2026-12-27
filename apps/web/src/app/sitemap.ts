import type { MetadataRoute } from "next";
import { SKUS } from "@ferret/core";

const SITE_URL = process.env.FERRET_SITE_URL || "https://ferret-nine.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const channels = ["gpt", "claude", "gemini", "coding", "grok", "infra"];

  return [
    { url: SITE_URL, lastModified: now, changeFrequency: "hourly", priority: 1 },
    { url: `${SITE_URL}/relays`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/official-prices`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/resets`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/submit`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/promote`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/pro`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/open-shop`, lastModified: now, changeFrequency: "weekly", priority: 0.75 },
    { url: `${SITE_URL}/disclosure`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    ...channels.map((ch) => ({
      url: `${SITE_URL}/c/${ch}`,
      lastModified: now,
      changeFrequency: "hourly" as const,
      priority: 0.85,
    })),
    ...SKUS.map((sku) => ({
      url: `${SITE_URL}/sku/${sku.id}`,
      lastModified: now,
      changeFrequency: "hourly" as const,
      priority: 0.8,
    })),
  ];
}
