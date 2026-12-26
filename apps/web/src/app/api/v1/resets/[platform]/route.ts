import { NextResponse } from "next/server";
import {
  FALLBACK_RESET_SNAPSHOTS,
  getPlatformMeta,
  type ResetApiPayload,
  type ResetPlatformKey,
} from "@ferret/core";

export const revalidate = 300;

const VALID_PLATFORMS = new Set<ResetPlatformKey>(["codex", "antigravity", "claude", "grok"]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ platform: string }> },
) {
  const { platform } = await context.params;
  const key = (VALID_PLATFORMS.has(platform as ResetPlatformKey) ? platform : "codex") as ResetPlatformKey;
  const meta = getPlatformMeta(key);
  const headers = {
    "Cache-Control": "public, max-age=120, s-maxage=300, stale-while-revalidate=1800",
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const upstream = await fetch(`https://aihot.news/api/v1/${meta.endpoint}`, {
      headers: { Accept: "application/json", "User-Agent": "Ferret-Monitor/0.1 (MIT)" },
      signal: controller.signal,
      next: { revalidate: 300 },
    });
    clearTimeout(timer);

    const ct = (upstream.headers.get("content-type") || "").toLowerCase();
    if (upstream.ok && ct.includes("application/json")) {
      const json = (await upstream.json()) as ResetApiPayload;
      if (Array.isArray(json.events) && json.events.length > 0) {
        return NextResponse.json({ ...json, sourceMode: "live" }, { headers });
      }
    }
  } catch {
    // Gracefully fall back to curated snapshot when upstream rate-limits or is unreachable
  }

  return NextResponse.json(FALLBACK_RESET_SNAPSHOTS[key], { headers });
}
