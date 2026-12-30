import { OFFICIAL_REGIONS, RELAY_PROVIDERS, SKUS, buildSummarySlice } from "@ferret/core";

export const revalidate = 300;

export async function GET() {
  const summary = buildSummarySlice();
  const lines: string[] = [
    "# 雪貂 · Ferret — AI 订阅与 API 中转开源比价雷达 (AGPL-3.0)",
    "",
    "> Open-source AI subscription landed-price comparison, API relay benchmark (¥ / official $1 usage), official regional price index, and official quota reset monitor.",
    "",
    "## Live Static JSON Slices (Edge-Cached)",
    "- Summary: `/api/v1/slices/summary.json` (or static `/slices/summary.json`)",
    "- API Relays: `/api/v1/slices/relays.json`",
    "- Official Low Regions: `/api/v1/slices/regions.json`",
    "- Quota Reset Monitor: `/api/v1/resets/codex`, `/api/v1/resets/antigravity`, `/api/v1/resets/claude`, `/api/v1/resets/grok`",
    "",
    "## Zero-Key MCP Integration",
    "```bash",
    "claude mcp add ferret -- npx -y ferret-price-mcp",
    "```",
    "",
    `## Current Subscription Landed Prices (FX 1 USD = ¥${summary.fxUsdCny})`,
    ...SKUS.map(
      (s) =>
        `- ${s.name} (\`${s.id}\`): Safe Min ¥${s.minSafeLandedCny} | Raw Min ¥${s.minLandedCny} | Official $${s.officialUsd} (¥${s.officialCny}) -> /api/v1/slices/sku-${s.id}.json`,
    ),
    "",
    "## Current API Relays (¥ per official $1 usage)",
    ...RELAY_PROVIDERS.map(
      (r) =>
        `- ${r.name} (${r.tier}): ¥${r.cnyPerOfficialUsd.toFixed(2)}/$1 (${r.officialRatioLabel}) | TTFT ${r.ttftMs}ms | 24h Uptime ${r.uptime24h}%`,
    ),
    "",
    "## Official Regional Reference Sample",
    ...OFFICIAL_REGIONS.slice(0, 6).map(
      (o) => `- ${o.productName} (${o.regionName}): ¥${o.cnyPrice} (${o.diffPercent > 0 ? `+${o.diffPercent}%` : `${o.diffPercent}%`} vs US)`,
    ),
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
    },
  });
}
