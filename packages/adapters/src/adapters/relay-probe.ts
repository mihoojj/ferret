import type { RelayRegistryEntry } from "@ferret/core";
import { assertSafePublicUrl } from "../security.js";

export interface RelayProbeOutcome {
  relayId: string;
  ok: boolean;
  ttftMs: number;
  statusCode: number | null;
  checkedAt: string;
  detectedModels?: string[];
  detectedCnyPerUsd?: number;
  gptCnyPerUsd?: number;
  claudeCnyPerUsd?: number;
  geminiCnyPerUsd?: number;
  systemName?: string;
  note?: string;
}

const FLAGSHIP_MODEL_MATCHERS: Array<{ label: string; pattern: RegExp }> = [
  { label: "Claude Opus", pattern: /claude[-_.\s]*(opus|fable)/i },
  { label: "Claude Sonnet", pattern: /claude[-_.\s]*sonnet/i },
  { label: "GPT-6 / 5.x", pattern: /\bgpt[-_.\s]*(6|5)/i },
  { label: "o3 / Codex", pattern: /\b(o3|codex)/i },
  { label: "Gemini 3 / 4", pattern: /gemini[-_.\s]*(4|3|2[._-]?5)/i },
  { label: "DeepSeek V4 / R1", pattern: /deepseek[-_.\s]*(v4|r1|v3)/i },
  { label: "Grok", pattern: /\bgrok/i },
  { label: "Kimi / GLM", pattern: /\b(kimi|glm[-_.\s]*5)/i },
];

function extractFlagshipModels(modelNames: string[]): string[] {
  const found = new Set<string>();
  for (const raw of modelNames) {
    for (const matcher of FLAGSHIP_MODEL_MATCHERS) {
      if (matcher.pattern.test(raw)) {
        found.add(matcher.label);
      }
    }
  }
  return Array.from(found).slice(0, 6);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

interface PricingModelRow {
  model_name?: string;
  enable_groups?: string[];
}

/**
 * Parses New-API / One-API zero-key `GET /api/pricing` JSON payload
 * and computes per-family real effective group multipliers for GPT / Claude / Gemini.
 */
async function fetchNewApiPricing(
  pricingUrl: string,
  timeoutMs: number,
): Promise<{
  models: string[];
  minGroupRatio?: number;
  gptRatio?: number;
  claudeRatio?: number;
  geminiRatio?: number;
  cnyPerCredit?: number;
}> {
  const safeUrl = assertSafePublicUrl(pricingUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(safeUrl.toString(), {
      headers: {
        Accept: "application/json",
        "User-Agent": "FerretRelayProber/0.1 (+https://github.com/mihoojj/ferret; MIT)",
      },
      signal: controller.signal,
    });
    if (!res.ok) return { models: [] };

    const json = (await res.json()) as {
      data?: PricingModelRow[];
      group_ratio?: Record<string, number>;
      cny_per_credit?: number;
    };

    const rows = Array.isArray(json?.data) ? json.data : [];
    const rawNames = rows.map((item) => String(item?.model_name ?? "").trim()).filter(Boolean);
    const models = extractFlagshipModels(rawNames);
    const groupRatio = json?.group_ratio && typeof json.group_ratio === "object" ? json.group_ratio : {};

    const pickFamilyMinRatio = (familyRe: RegExp): number | undefined => {
      const ratios: number[] = [];
      for (const row of rows) {
        const name = String(row?.model_name ?? "");
        if (!familyRe.test(name)) continue;
        const groups = Array.isArray(row?.enable_groups) ? row.enable_groups : [];
        for (const g of groups) {
          const r = groupRatio[g];
          if (typeof r === "number" && Number.isFinite(r) && r >= 0.005) {
            ratios.push(r);
          }
        }
      }
      if (ratios.length === 0) return undefined;
      ratios.sort((a, b) => a - b);
      // Use lowest positive group ratio for that model family
      return ratios[0];
    };

    const allRatios = Object.values(groupRatio)
      .filter((n): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0.05)
      .sort((a, b) => a - b);

    const cnyPerCredit =
      typeof json?.cny_per_credit === "number" && Number.isFinite(json.cny_per_credit) && json.cny_per_credit > 0
        ? json.cny_per_credit
        : undefined;

    return {
      models,
      minGroupRatio: allRatios.length ? allRatios[Math.floor(allRatios.length * 0.35)] : undefined,
      gptRatio: pickFamilyMinRatio(/\b(gpt[-_.\s]*(6|5|4o)|o3|codex)/i),
      claudeRatio: pickFamilyMinRatio(/claude[-_.\s]*(opus|sonnet|fable|haiku)/i),
      geminiRatio: pickFamilyMinRatio(/gemini[-_.\s]*(4|3|2[._-]?5)/i),
      cnyPerCredit,
    };
  } catch {
    return { models: [] };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Lightweight zero-key health, latency & New-API `/api/pricing` per-model probe.
 */
export async function probeRelayEndpoint(
  entry: RelayRegistryEntry,
  timeoutMs = 5000,
): Promise<RelayProbeOutcome> {
  const checkedAt = new Date().toISOString();
  let safeUrl: URL;
  try {
    safeUrl = assertSafePublicUrl(entry.probeUrl);
  } catch (err) {
    return {
      relayId: entry.id,
      ok: false,
      ttftMs: timeoutMs,
      statusCode: null,
      checkedAt,
      note: err instanceof Error ? err.message : "Invalid probeUrl",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = performance.now();
  try {
    const res = await fetch(safeUrl.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "FerretRelayProber/0.1 (+https://github.com/mihoojj/ferret; MIT)",
      },
      signal: controller.signal,
    });
    const elapsed = Math.max(1, Math.round(performance.now() - start));
    const ok = res.status === 200 || res.status === 401 || res.status === 403;

    let systemName: string | undefined;
    let baseCnyPerCredit: number | undefined;

    if (res.status === 200) {
      try {
        const statusJson = (await res.json()) as {
          data?: {
            system_name?: string;
            usd_exchange_rate?: number;
            price?: number;
          };
        };
        if (statusJson?.data?.system_name) {
          systemName = String(statusJson.data.system_name);
        }
        const rate = Number(statusJson?.data?.price ?? statusJson?.data?.usd_exchange_rate);
        if (Number.isFinite(rate) && rate > 0 && rate <= 20) {
          baseCnyPerCredit = round2(rate);
        }
      } catch {
        // non-JSON /api/status response is still valid health signal
      }
    }

    let detectedModels: string[] | undefined;
    let detectedCnyPerUsd: number | undefined;
    let gptCnyPerUsd: number | undefined;
    let claudeCnyPerUsd: number | undefined;
    let geminiCnyPerUsd: number | undefined;

    const derivedPricingUrl =
      entry.pricingUrl ||
      (safeUrl.pathname.endsWith("/api/status")
        ? new URL("/api/pricing", safeUrl.origin).toString()
        : undefined);

    if (ok && derivedPricingUrl) {
      const pricing = await fetchNewApiPricing(derivedPricingUrl, Math.min(timeoutMs, 5000));
      if (pricing.models.length > 0) {
        detectedModels = pricing.models;
      }
      const creditRate = pricing.cnyPerCredit ?? baseCnyPerCredit ?? 1;
      if (pricing.gptRatio !== undefined) {
        gptCnyPerUsd = Math.max(0.02, round2(creditRate * pricing.gptRatio));
      }
      if (pricing.claudeRatio !== undefined) {
        claudeCnyPerUsd = Math.max(0.02, round2(creditRate * pricing.claudeRatio));
      }
      if (pricing.geminiRatio !== undefined) {
        geminiCnyPerUsd = Math.max(0.02, round2(creditRate * pricing.geminiRatio));
      }
      if (pricing.minGroupRatio !== undefined) {
        detectedCnyPerUsd = Math.max(0.05, round2(creditRate * pricing.minGroupRatio));
      } else if (baseCnyPerCredit) {
        detectedCnyPerUsd = baseCnyPerCredit;
      }
    }

    return {
      relayId: entry.id,
      ok,
      ttftMs: elapsed,
      statusCode: res.status,
      checkedAt,
      detectedModels,
      detectedCnyPerUsd,
      gptCnyPerUsd,
      claudeCnyPerUsd,
      geminiCnyPerUsd,
      systemName,
      note: ok
        ? `HTTP ${res.status} (${elapsed}ms)${detectedModels ? ` · 识别 ${detectedModels.length} 主力模型系` : ""}`
        : `异常状态 HTTP ${res.status}`,
    };
  } catch (err) {
    const elapsed = Math.max(1, Math.round(performance.now() - start));
    return {
      relayId: entry.id,
      ok: false,
      ttftMs: elapsed,
      statusCode: null,
      checkedAt,
      note: err instanceof Error ? err.message : "探活失败",
    };
  } finally {
    clearTimeout(timer);
  }
}
