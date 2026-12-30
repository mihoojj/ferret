#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  FALLBACK_RESET_SNAPSHOTS,
  OFFICIAL_REGIONS,
  RELAY_PROVIDERS,
  SKUS,
  computeResetStats,
  getPlatformMeta,
  getSkuById,
} from "@ferret/core";
import type {
  OfficialRegionOffer,
  RelayProvider,
  ResetApiPayload,
  ResetPlatformKey,
  SkuItem,
} from "@ferret/core";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_SLICES_DIR = path.resolve(__dirname, "../../../apps/web/data/slices");
const REMOTE_BASE_URL = process.env.FERRET_API_URL?.replace(/\/+$/, "");
const REMOTE_API_KEY = process.env.FERRET_API_KEY?.trim();

async function loadSliceData<T>(sliceName: string): Promise<T | null> {
  if (REMOTE_BASE_URL) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      if (REMOTE_API_KEY) headers["x-ferret-api-key"] = REMOTE_API_KEY;
      const res = await fetch(`${REMOTE_BASE_URL}/api/v1/slices/${sliceName}`, {
        headers,
        signal: controller.signal,
      });
      if (res.ok) {
        return (await res.json()) as T;
      }
    } catch {
      // fall through to local slice or bundled snapshot
    } finally {
      clearTimeout(timer);
    }
  }

  try {
    const raw = await readFile(path.join(LOCAL_SLICES_DIR, `${sliceName}.json`), "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function loadAllSkus(): Promise<SkuItem[]> {
  const loaded = await Promise.all(
    SKUS.map(async (seed) => (await loadSliceData<SkuItem>(`sku-${seed.id}`)) ?? seed),
  );
  return loaded;
}

async function loadRelays(): Promise<RelayProvider[]> {
  const slice = await loadSliceData<{ items?: RelayProvider[] }>("relays");
  return slice?.items && slice.items.length > 0 ? slice.items : RELAY_PROVIDERS;
}

async function loadRegions(): Promise<OfficialRegionOffer[]> {
  const slice = await loadSliceData<{ items?: OfficialRegionOffer[] }>("regions");
  return slice?.items && slice.items.length > 0 ? slice.items : OFFICIAL_REGIONS;
}

async function loadResets(platform: ResetPlatformKey): Promise<ResetApiPayload> {
  const meta = getPlatformMeta(platform);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(`https://aihot.news/api/v1/${meta.endpoint}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "FerretPriceMCP/0.1 (+https://github.com/mihoojj/ferret; MIT)",
      },
      signal: controller.signal,
    });
    if (res.ok) {
      const payload = (await res.json()) as ResetApiPayload;
      if (Array.isArray(payload.events)) {
        return { ...payload, sourceMode: "live" };
      }
    }
  } catch {
    // fall back to bundled snapshot
  } finally {
    clearTimeout(timer);
  }
  return { ...FALLBACK_RESET_SNAPSHOTS[platform], sourceMode: "cached_snapshot" };
}

const server = new McpServer({
  name: "ferret-price-mcp",
  version: "0.1.0",
});

server.tool(
  "search_ai_prices",
  "Search real landed CNY/USDT prices for AI subscriptions (ChatGPT Plus/Pro, Claude Pro/Max, Gemini, Cursor, Grok, etc.) with pitfall filtering.",
  {
    query: z.string().optional().describe("Product keyword or SKU id, e.g. 'chatgpt-plus', 'claude', 'cursor'"),
    excludeFirstLoginOnly: z.boolean().default(true).describe("Filter out '仅保首登' risky offers"),
    excludePasswordRequired: z.boolean().default(false).describe("Filter out offers requiring account password"),
  },
  async ({ query, excludeFirstLoginOnly, excludePasswordRequired }) => {
    const allSkus = await loadAllSkus();
    const q = (query || "").trim().toLowerCase();
    const matched = q
      ? allSkus.filter(
          (s) =>
            s.id.toLowerCase().includes(q) ||
            s.name.toLowerCase().includes(q) ||
            s.brandName.toLowerCase().includes(q),
        )
      : allSkus;

    const results = matched.map((sku) => {
      const filteredQuotes = sku.quotes.filter((item) => {
        if (item.stock <= 0) return false;
        if (excludeFirstLoginOnly && item.firstLoginOnly) return false;
        if (excludePasswordRequired && item.requiresPassword) return false;
        return true;
      });
      return {
        skuId: sku.id,
        name: sku.name,
        officialUsd: sku.officialUsd,
        officialCny: sku.officialCny,
        minSafeLandedCny: filteredQuotes[0]?.landedPriceCny ?? sku.minSafeLandedCny,
        topOffers: filteredQuotes.slice(0, 3).map((offer) => ({
          merchant: offer.merchantName,
          landedPriceCny: offer.landedPriceCny,
          usdtPrice: offer.usdtPrice,
          feeRate: `${Math.round(offer.paymentFeeRate * 100)}%`,
          warranty: offer.warrantyLabel,
          tags: offer.tags.map((t) => t.label),
          stock: offer.stock,
        })),
      };
    });

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ count: results.length, results }, null, 2),
        },
      ],
    };
  },
);

server.tool(
  "compare_api_relays",
  "Compare AI API relay providers by real cost per official $1 usage (¥/$1), 24h uptime, and TTFT latency.",
  {
    model: z.string().optional().describe("Filter by model name, e.g. 'Claude', 'GPT-5', 'Gemini'"),
    maxCnyPerUsd: z.number().optional().describe("Maximum acceptable CNY per official $1 usage"),
  },
  async ({ model, maxCnyPerUsd }) => {
    const relays = await loadRelays();
    const q = (model || "").trim().toLowerCase();
    const items = relays
      .filter((r) => {
        if (q && !r.models.some((m) => m.toLowerCase().includes(q))) return false;
        if (maxCnyPerUsd !== undefined && r.cnyPerOfficialUsd > maxCnyPerUsd) return false;
        return true;
      })
      .sort((a, b) => a.cnyPerOfficialUsd - b.cnyPerOfficialUsd);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ count: items.length, relays: items }, null, 2),
        },
      ],
    };
  },
);

server.tool(
  "get_quota_resets",
  "Check live official quota reset history & bonus reset credits for Codex, Antigravity, Claude, or Grok Bot.",
  {
    platform: z.enum(["codex", "antigravity", "claude", "grok"]).default("codex"),
  },
  async ({ platform }) => {
    const meta = getPlatformMeta(platform);
    const snapshot = await loadResets(platform);
    const stats = computeResetStats(snapshot.events, snapshot.today);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              platform: meta.name,
              sourceMode: snapshot.sourceMode,
              accounts: meta.accountsLabel,
              stats,
              recentEvents: snapshot.events.slice(0, 5),
            },
            null,
            2,
          ),
        },
      ],
    };
  },
);

server.tool(
  "get_official_low_regions",
  "Compare official regional subscription prices (Turkey, Nigeria, Japan, Brazil, US, etc.) in CNY with live FX rates.",
  {
    product: z.string().optional().describe("Optional product name filter, e.g. 'ChatGPT Plus', 'Claude Pro'"),
  },
  async ({ product }) => {
    const regions = await loadRegions();
    const q = (product || "").trim().toLowerCase();
    const items = q
      ? regions.filter((r) => r.productName.toLowerCase().includes(q))
      : regions;
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ count: items.length, regions: items }, null, 2),
        },
      ],
    };
  },
);

server.tool(
  "get_sku_detail",
  "Get full quote breakdown & 30-day price history for a specific SKU id.",
  {
    skuId: z.string().describe("SKU ID such as 'chatgpt-plus', 'claude-max-5x', 'cursor-pro'"),
  },
  async ({ skuId }) => {
    const sku = (await loadSliceData<SkuItem>(`sku-${skuId}`)) ?? getSkuById(skuId);
    if (!sku) {
      return {
        content: [{ type: "text", text: JSON.stringify({ error: `SKU not found: ${skuId}` }) }],
        isError: true,
      };
    }
    return {
      content: [{ type: "text", text: JSON.stringify(sku, null, 2) }],
    };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("ferret-price-mcp fatal:", err);
  process.exit(1);
});
