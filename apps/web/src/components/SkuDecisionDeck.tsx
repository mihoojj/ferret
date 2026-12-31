"use client";

import { useMemo, useState } from "react";
import {
  BRAND_BUYING_GUIDES,
  SKU_TO_OFFICIAL_PRODUCT,
  type OfficialRegionOffer,
  type SkuItem,
  type SkuSummary,
} from "@ferret/core";
import { formatCny } from "@/lib/price";

interface SkuDecisionDeckProps {
  sku: SkuItem;
  allSkus: SkuSummary[];
  regions: OfficialRegionOffer[];
  currency: "CNY" | "USDT";
  fxUsdCny?: number;
  onSelectSku: (skuId: string) => void;
}

export function SkuDecisionDeck({
  sku,
  allSkus,
  regions,
  currency,
  fxUsdCny = 6.69,
  onSelectSku,
}: SkuDecisionDeckProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const chart = useMemo(() => {
    const history = sku.priceHistory30d ?? [];
    if (history.length < 2) return null;

    const toDisplay = (cny: number) =>
      currency === "CNY" ? cny : Math.round((cny / fxUsdCny) * 100) / 100;

    const values = history.map((p) => toDisplay(p.minCny));
    const officialRef = toDisplay(sku.officialCny);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const sortedVals = [...values].sort((a, b) => a - b);
    const medianVal = sortedVals[Math.floor(sortedVals.length / 2)] ?? values[values.length - 1]!;
    const first = values[0]!;
    const last = values[values.length - 1]!;
    const delta = last - first;

    const showOfficialLine = officialRef > 0 && officialRef <= maxVal * 2.1 && officialRef >= minVal * 0.5;
    const yMin = Math.max(0, Math.min(minVal, showOfficialLine ? officialRef : minVal) * 0.9);
    const yMax = Math.max(maxVal, showOfficialLine ? officialRef : maxVal) * 1.08;
    const span = Math.max(yMax - yMin, 1);

    const width = 460;
    const height = 148;
    const padL = 42;
    const padR = 56;
    const padT = 16;
    const padB = 24;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const mapY = (v: number) => padT + plotH - ((v - yMin) / span) * plotH;

    const coords = values.map((val, idx) => ({
      x: padL + (idx / (values.length - 1)) * plotW,
      y: mapY(val),
      val,
      date: history[idx]!.date,
    }));

    const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
    const areaPath =
      `M ${coords[0]!.x.toFixed(1)},${padT + plotH} ` +
      coords.map((c) => `L ${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ") +
      ` L ${coords[coords.length - 1]!.x.toFixed(1)},${padT + plotH} Z`;

    const yTicks = [yMax, yMin + span * 0.5, yMin].map((v) => ({
      val: v,
      y: mapY(v),
    }));

    return {
      width,
      height,
      padL,
      padR,
      padT,
      padB,
      plotH,
      coords,
      polyline,
      areaPath,
      yTicks,
      minVal,
      maxVal,
      medianVal,
      delta,
      officialRef,
      officialY: mapY(officialRef),
      showOfficialLine,
    };
  }, [sku, currency, fxUsdCny]);

  const channelSources = useMemo(() => {
    const counts = new Map<string, number>();
    const tracked = new Set(["菲区", "美区", "日区", "智利区", "银行卡充", "iOS内购", "卡密兑换", "自动发货", "独享"]);
    for (const q of sku.quotes) {
      for (const t of q.tags) {
        if (tracked.has(t.label)) {
          counts.set(t.label, (counts.get(t.label) ?? 0) + 1);
        }
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
  }, [sku.quotes]);

  const matchingRegions = useMemo(() => {
    const prod = SKU_TO_OFFICIAL_PRODUCT[sku.id];
    if (!prod) return [];
    return regions
      .filter((r) => r.productName === prod)
      .sort((a, b) => a.cnyPrice - b.cnyPrice);
  }, [sku.id, regions]);

  // History holds observed days only, so say how many there are instead of implying 30
  const historyDays = sku.priceHistory30d?.length ?? 0;
  const spanLabel = historyDays >= 30 ? "近 30 天" : `近 ${historyDays} 天`;

  const guide = BRAND_BUYING_GUIDES[sku.categoryGroup];
  const skuMap = useMemo(() => new Map(allSkus.map((s) => [s.id, s])), [allSkus]);

  const symbol = currency === "CNY" ? "¥" : "$";
  const digits = currency === "CNY" ? 1 : 2;
  const activePoint =
    chart && hoverIdx !== null && chart.coords[hoverIdx]
      ? chart.coords[hoverIdx]!
      : chart?.coords[chart.coords.length - 1] ?? null;

  return (
    <div className="flex flex-col gap-3.5">
      {/* 1. Large 30-Day Trend Chart + Market Snapshot Card + Inline Official Region Comparison */}
      <div className="surface-card overflow-hidden rounded-2xl">
        {chart && activePoint ? (
          <div
            className="grid grid-cols-1 border-b lg:grid-cols-[minmax(0,1.45fr)_minmax(260px,1fr)]"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            {/* Left: 30d Area Chart with Official US Reference Line */}
            <div
              className="border-b p-4 sm:px-6 lg:border-r lg:border-b-0"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-semibold text-[var(--ink-primary)]">
                    {spanLabel}最低到手价
                  </span>
                  <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                    {activePoint.date.slice(5)} ·{" "}
                    <strong className="font-medium text-[var(--ink-primary)]">
                      {symbol}
                      {activePoint.val.toFixed(digits)}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-[var(--ink-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="inline-block h-[2px] w-2.5"
                      style={{ backgroundColor: "var(--qt-accent)" }}
                    />
                    最低价
                  </span>
                  {chart.showOfficialLine ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block w-3 border-t border-dashed"
                        style={{ borderColor: "var(--ink-muted)" }}
                      />
                      美区官价 {symbol}
                      {chart.officialRef.toFixed(0)}
                    </span>
                  ) : null}
                </div>
              </div>

              <svg
                viewBox={`0 0 ${chart.width} ${chart.height}`}
                className="h-[148px] w-full overflow-visible"
                onMouseLeave={() => setHoverIdx(null)}
                role="img"
                aria-label={`${spanLabel}最低到手价走势折线图`}
              >
                <defs>
                  <linearGradient id={`ferretArea-${sku.id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--qt-accent)" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="var(--qt-accent)" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {chart.yTicks.map((t, i) => (
                  <g key={i}>
                    <line
                      x1={chart.padL}
                      y1={t.y}
                      x2={chart.width - chart.padR}
                      y2={t.y}
                      stroke="var(--border-subtle)"
                      strokeWidth="1"
                    />
                    <text
                      x={chart.padL - 6}
                      y={t.y + 4}
                      textAnchor="end"
                      fill="var(--ink-muted)"
                      fontSize="10.5"
                      className="font-mono-num"
                    >
                      {t.val.toFixed(0)}
                    </text>
                  </g>
                ))}

                {chart.showOfficialLine ? (
                  <g>
                    <line
                      x1={chart.padL}
                      y1={chart.officialY}
                      x2={chart.width - chart.padR}
                      y2={chart.officialY}
                      stroke="var(--ink-muted)"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    <text
                      x={chart.width - chart.padR + 6}
                      y={chart.officialY + 4}
                      fill="var(--ink-muted)"
                      fontSize="10.5"
                      className="font-mono-num"
                    >
                      {symbol}
                      {chart.officialRef.toFixed(0)}
                    </text>
                  </g>
                ) : null}

                <path d={chart.areaPath} fill={`url(#ferretArea-${sku.id})`} />
                <polyline
                  fill="none"
                  stroke="var(--qt-accent)"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={chart.polyline}
                />

                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r="3.8"
                  fill="var(--qt-accent)"
                  stroke="var(--bg-surface-1)"
                  strokeWidth="1.8"
                />
                <text
                  x={chart.width - chart.padR + 6}
                  y={chart.coords[chart.coords.length - 1]!.y + 4}
                  fill="var(--qt-accent-ink)"
                  fontSize="11.5"
                  fontWeight="600"
                  className="font-mono-num"
                >
                  {chart.coords[chart.coords.length - 1]!.val.toFixed(digits)}
                </text>

                {/* X-axis 4 date labels */}
                {[
                  ...new Set([
                    0,
                    Math.floor(chart.coords.length / 3),
                    Math.floor((chart.coords.length * 2) / 3),
                    chart.coords.length - 1,
                  ]),
                ].map(
                  (idx) => {
                    const c = chart.coords[idx];
                    if (!c) return null;
                    return (
                      <text
                        key={idx}
                        x={c.x}
                        y={chart.height - 5}
                        textAnchor="middle"
                        fill="var(--ink-muted)"
                        fontSize="10.5"
                        className="font-mono-num"
                      >
                        {c.date.slice(5)}
                      </text>
                    );
                  },
                )}

                {chart.coords.map((pt, idx) => (
                  <rect
                    key={pt.date}
                    x={pt.x - (chart.width - chart.padL - chart.padR) / chart.coords.length / 2}
                    y={chart.padT}
                    width={(chart.width - chart.padL - chart.padR) / chart.coords.length}
                    height={chart.plotH}
                    fill="transparent"
                    onMouseEnter={() => setHoverIdx(idx)}
                  />
                ))}
              </svg>
            </div>

            {/* Right: Market Snapshot Card */}
            <div className="flex flex-col justify-between gap-3.5 p-4 sm:px-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[var(--ink-primary)]">
                  {spanLabel}行情
                </span>
                <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                  {sku.quotesCount} 条在售报价
                </span>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                <div>
                  <div className="text-xs text-[var(--ink-muted)]">中位价</div>
                  <div className="font-mono-num mt-0.5 text-[16px] font-semibold text-[var(--ink-primary)]">
                    {symbol}
                    {chart.medianVal.toFixed(digits)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--ink-muted)]">期间变化</div>
                  <div
                    className="font-mono-num mt-0.5 text-[16px] font-semibold"
                    style={{
                      color:
                        chart.delta <= 0 ? "var(--qt-accent-ink)" : "var(--status-warn)",
                    }}
                  >
                    {Math.abs(chart.delta) < 0.1
                      ? "持平"
                      : `${chart.delta < 0 ? "↓" : "↑"} ${symbol}${Math.abs(chart.delta).toFixed(digits)}`}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--ink-muted)]">期间最低</div>
                  <div className="font-mono-num mt-0.5 text-[15px] font-medium text-[var(--ink-primary)]">
                    {symbol}
                    {chart.minVal.toFixed(digits)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--ink-muted)]">期间最高</div>
                  <div className="font-mono-num mt-0.5 text-[15px] font-medium text-[var(--ink-primary)]">
                    {symbol}
                    {chart.maxVal.toFixed(digits)}
                  </div>
                </div>
              </div>

              {channelSources.length > 0 ? (
                <div>
                  <div className="mb-1.5 text-xs text-[var(--ink-muted)]">主要货源特征</div>
                  <div className="flex flex-wrap gap-1.5">
                    {channelSources.map(([label, cnt]) => (
                      <span
                        key={label}
                        className="qt-tag-neutral inline-flex h-[22px] items-center rounded-[5px] px-2 text-xs"
                      >
                        {label}{" "}
                        <span className="font-mono-num ml-1 opacity-70">{cnt}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Embedded Official Regional Comparison for THIS SKU */}
        {matchingRegions.length > 0 ? (
          <div>
            <div
              className="flex items-center justify-between border-b px-4 py-3 sm:px-6"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <span className="text-sm font-semibold text-[var(--ink-primary)]">
                各区官方价对比（2026 核验）
              </span>
              <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                美区 ¥{sku.officialCny.toFixed(0)} · 共 {matchingRegions.length} 个官方渠道
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr
                    className="border-b text-xs text-[var(--ink-muted)]"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-surface-2)",
                    }}
                  >
                    <th className="px-4 py-2 font-medium sm:px-6">官方渠道</th>
                    <th className="px-4 py-2 text-right font-medium">原币标价</th>
                    <th className="px-4 py-2 text-right font-medium">实时折合人民币</th>
                    <th className="px-4 py-2 text-right font-medium sm:px-6">
                      较本站底价 ({formatCny(sku.minLandedCny)})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y text-[13px]" style={{ borderColor: "var(--border-subtle)" }}>
                  {matchingRegions.map((r) => {
                    const diff = sku.minLandedCny - r.cnyPrice;
                    const savePct = r.cnyPrice > 0 ? Math.round(((r.cnyPrice - sku.minLandedCny) / r.cnyPrice) * 100) : 0;
                    return (
                      <tr
                        key={r.id}
                        className="transition-colors hover:bg-[var(--qt-row-hover)]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <td className="px-4 py-2.5 font-medium text-[var(--ink-primary)] sm:px-6">
                          {r.regionName}
                        </td>
                        <td className="font-mono-num px-4 py-2.5 text-right text-[var(--ink-secondary)]">
                          {r.localCurrency} {r.localPrice.toLocaleString()}
                        </td>
                        <td className="font-mono-num px-4 py-2.5 text-right font-medium text-[var(--ink-primary)]">
                          ¥{r.cnyPrice.toFixed(1)}
                        </td>
                        <td
                          className="font-mono-num px-4 py-2.5 text-right sm:px-6"
                          style={{
                            color: diff <= 0 ? "var(--qt-accent-ink)" : "var(--ink-secondary)",
                          }}
                        >
                          {diff < -0.5
                            ? `卡网省 ¥${Math.abs(diff).toFixed(1)} (${savePct}%)`
                            : diff > 0.5
                              ? `有卡自充省 ¥${diff.toFixed(1)}`
                              : "基本持平"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </div>

      {/* 2. Brand Spec Buying Guide Table */}
      {guide ? (
        <div className="surface-card overflow-hidden rounded-2xl">
          <div
            className="border-b px-4 py-3.5 sm:px-6"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">{guide.title}</h3>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{guide.subtitle}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr
                  className="border-b text-xs text-[var(--ink-muted)]"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-surface-2)",
                  }}
                >
                  <th className="px-4 py-2 font-medium sm:px-6">规格形态</th>
                  <th className="px-4 py-2 font-medium">交付与权益</th>
                  <th className="px-4 py-2 font-medium">实时价格带</th>
                  <th className="px-4 py-2 font-medium">适合人群</th>
                  <th className="px-4 py-2 font-medium sm:px-6">避坑要点</th>
                </tr>
              </thead>
              <tbody className="divide-y text-[13px]" style={{ borderColor: "var(--border-subtle)" }}>
                {guide.rows.map((row) => {
                  const targetSku = row.skuId ? skuMap.get(row.skuId) : undefined;
                  return (
                    <tr
                      key={row.spec}
                      className="transition-colors hover:bg-[var(--qt-row-hover)]"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap sm:px-6">
                        {targetSku ? (
                          <button
                            type="button"
                            onClick={() => onSelectSku(targetSku.id)}
                            className="font-medium text-[var(--ink-primary)] hover:underline"
                          >
                            {row.spec}
                          </button>
                        ) : (
                          <span className="font-medium text-[var(--ink-primary)]">{row.spec}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--ink-secondary)]">{row.delivery}</td>
                      <td className="font-mono-num px-4 py-2.5 whitespace-nowrap text-[var(--qt-accent-ink)]">
                        {targetSku && targetSku.quotesCount > 0
                          ? `¥${targetSku.minLandedCny.toFixed(0)} ~ ¥${targetSku.maxLandedCny.toFixed(0)}`
                          : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--ink-secondary)]">{row.audience}</td>
                      <td className="px-4 py-2.5 text-xs text-[var(--ink-muted)] sm:px-6">
                        {row.risk}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
