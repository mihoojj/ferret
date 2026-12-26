import { DEFAULT_USD_CNY_RATE, round1 } from "@ferret/core";
import type { OfficialRegionOffer } from "@ferret/core";

export interface FxRateResult {
  source: string;
  fetchedAt: string;
  usdToCurrency: Record<string, number>;
  usdCny: number;
}

const BASELINE_USD_TO_CURRENCY: Record<string, number> = {
  USD: 1,
  CNY: DEFAULT_USD_CNY_RATE,
  TRY: 35.75,
  NGN: 1545,
  INR: 85.8,
  JPY: 153.4,
  BRL: 5.88,
  IDR: 16180,
  EUR: 0.95,
  GBP: 0.79,
  PHP: 57.8,
  VND: 25450,
  HKD: 7.78,
  KRW: 1450,
  EGP: 50.6,
  CLP: 985,
  PKR: 278.5,
  NZD: 1.74,
  BOB: 6.91,
  BDT: 121.5,
  CAD: 1.43,
};

async function fetchJsonWithTimeout(url: string, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "FerretPriceBot/0.1 (+https://github.com/mihoojj/ferret; MIT)",
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetches live no-key FX rates for official region price conversion.
 * Falls back gracefully to curated baseline rates when offline.
 */
export async function fetchLiveFxRates(timeoutMs = 5000): Promise<FxRateResult> {
  const fetchedAt = new Date().toISOString();

  // Primary: Open ExchangeRate API (supports NGN, TRY, IDR, BRL, JPY, CNY without key)
  try {
    const data = (await fetchJsonWithTimeout(
      "https://open.er-api.com/v6/latest/USD",
      timeoutMs,
    )) as { result?: string; rates?: Record<string, number> };

    if (data?.result === "success" && data.rates && typeof data.rates.CNY === "number") {
      const merged: Record<string, number> = {
        ...BASELINE_USD_TO_CURRENCY,
        ...data.rates,
      };
      return {
        source: "open.er-api.com",
        fetchedAt,
        usdToCurrency: merged,
        usdCny: Math.round(merged.CNY * 100) / 100,
      };
    }
  } catch {
    // fall through to secondary source
  }

  // Secondary: jsDelivr open currency mirror (fast globally & in CN)
  try {
    const data = (await fetchJsonWithTimeout(
      "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json",
      timeoutMs,
    )) as { usd?: Record<string, number> };

    if (data?.usd && typeof data.usd.cny === "number") {
      const merged: Record<string, number> = { ...BASELINE_USD_TO_CURRENCY };
      for (const [k, v] of Object.entries(data.usd)) {
        if (typeof v === "number" && Number.isFinite(v)) {
          merged[k.toUpperCase()] = v;
        }
      }
      return {
        source: "jsdelivr-currency-api",
        fetchedAt,
        usdToCurrency: merged,
        usdCny: Math.round(merged.CNY * 100) / 100,
      };
    }
  } catch {
    // fall through to Frankfurter
  }

  // Tertiary: Frankfurter (ECB rates)
  try {
    const data = (await fetchJsonWithTimeout(
      "https://api.frankfurter.app/latest?from=USD",
      timeoutMs,
    )) as { rates?: Record<string, number> };

    if (data?.rates && typeof data.rates.CNY === "number") {
      const merged: Record<string, number> = {
        ...BASELINE_USD_TO_CURRENCY,
        ...data.rates,
      };
      return {
        source: "api.frankfurter.app",
        fetchedAt,
        usdToCurrency: merged,
        usdCny: Math.round(merged.CNY * 100) / 100,
      };
    }
  } catch {
    // fall through to baseline
  }

  return {
    source: "baseline_fallback",
    fetchedAt,
    usdToCurrency: { ...BASELINE_USD_TO_CURRENCY },
    usdCny: DEFAULT_USD_CNY_RATE,
  };
}

/**
 * Recalculates CNY prices and US diff % for all official regional offers using live FX rates.
 */
export function applyFxRatesToRegions(
  regions: OfficialRegionOffer[],
  fx: FxRateResult,
): OfficialRegionOffer[] {
  const usPriceByProduct = new Map<string, number>();

  // First pass: calculate CNY for every offer
  const converted = regions.map((r) => {
    const rateToUsd = fx.usdToCurrency[r.localCurrency.toUpperCase()];
    const cnyPrice =
      rateToUsd && rateToUsd > 0
        ? round1((r.localPrice / rateToUsd) * fx.usdCny)
        : r.cnyPrice;

    if (r.regionCode.toUpperCase() === "US") {
      usPriceByProduct.set(r.productName, cnyPrice);
    }
    return { ...r, cnyPrice };
  });

  // Second pass: update usCnyPrice and diffPercent
  return converted.map((r) => {
    const usCny =
      usPriceByProduct.get(r.productName) ??
      round1((r.usCnyPrice / DEFAULT_USD_CNY_RATE) * fx.usdCny);
    const diffPercent = usCny > 0 ? Math.round(((r.cnyPrice - usCny) / usCny) * 100) : r.diffPercent;
    return {
      ...r,
      usCnyPrice: usCny,
      diffPercent,
    };
  });
}
