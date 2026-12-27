/**
 * Zero-dependency Upstash Redis REST client (compatible with Vercel Free / Hobby).
 * Gracefully no-ops when UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are unset.
 */

export function isUpstashConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim(),
  );
}

export async function upstashPipeline(
  commands: Array<Array<string | number>>,
  timeoutMs = 900,
): Promise<Array<{ result?: unknown; error?: string }> | null> {
  const baseUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!baseUrl || !token) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as Array<{ result?: unknown; error?: string }>;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkDistributedRateLimit(
  key: string,
  maxHits: number,
  windowSec: number,
): Promise<boolean | null> {
  if (!isUpstashConfigured()) return null;
  const results = await upstashPipeline([
    ["INCR", key],
    ["EXPIRE", key, windowSec, "NX"],
  ]);
  if (!results || typeof results[0]?.result !== "number") return null;
  return results[0].result <= maxHits;
}
