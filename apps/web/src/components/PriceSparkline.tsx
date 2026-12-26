"use client";

import { useMemo, useState } from "react";
import type { PriceHistoryPoint } from "@ferret/core";

interface PriceSparklineProps {
  history?: PriceHistoryPoint[];
  currency: "CNY" | "USDT";
  fxUsdCny?: number;
}

export function PriceSparkline({
  history,
  currency,
  fxUsdCny = 7.24,
}: PriceSparklineProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const metrics = useMemo(() => {
    if (!history || history.length < 2) return null;
    const values = history.map((p) =>
      currency === "CNY" ? p.safeMinCny : Math.round((p.safeMinCny / fxUsdCny) * 100) / 100,
    );
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = Math.max(max - min, 0.5);
    const first = values[0]!;
    const last = values[values.length - 1]!;
    const deltaPct = first > 0 ? ((last - first) / first) * 100 : 0;

    const width = 320;
    const height = 34;
    const padX = 4;
    const padY = 5;

    const coords = values.map((val, idx) => {
      const x = padX + (idx / (values.length - 1)) * (width - padX * 2);
      const y = height - padY - ((val - min) / span) * (height - padY * 2);
      return { x, y, val, date: history[idx]!.date };
    });

    const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
    const areaPath =
      `M ${coords[0]!.x.toFixed(1)},${height - 2} ` +
      coords.map((c) => `L ${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ") +
      ` L ${coords[coords.length - 1]!.x.toFixed(1)},${height - 2} Z`;

    return { values, min, max, deltaPct, width, height, coords, polyline, areaPath };
  }, [history, currency, fxUsdCny]);

  if (!metrics) return null;

  const activePoint =
    hoverIdx !== null && metrics.coords[hoverIdx]
      ? metrics.coords[hoverIdx]!
      : metrics.coords[metrics.coords.length - 1]!;
  const symbol = currency === "CNY" ? "¥" : "$";
  const digits = currency === "CNY" ? 1 : 2;
  const deltaText =
    Math.abs(metrics.deltaPct) < 0.1
      ? "持平"
      : `${metrics.deltaPct > 0 ? "+" : ""}${metrics.deltaPct.toFixed(1)}%`;

  return (
    <div
      className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t pt-3"
      style={{ borderColor: "var(--border-subtle)" }}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="text-[var(--ink-muted)]">30 天稳妥底价走势</span>
        <span className="font-mono-num text-[var(--ink-secondary)]">
          低 {symbol}
          {metrics.min.toFixed(digits)} · 高 {symbol}
          {metrics.max.toFixed(digits)}
        </span>
        <span
          className="font-mono-num font-medium"
          style={{
            color:
              metrics.deltaPct <= 0 ? "var(--qt-accent-ink)" : "var(--status-warn)",
          }}
        >
          近 30 天 {deltaText}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <span className="font-mono-num text-xs text-[var(--ink-muted)]">
          {activePoint.date.slice(5)}{" "}
          <strong className="font-medium text-[var(--ink-primary)]">
            {symbol}
            {activePoint.val.toFixed(digits)}
          </strong>
        </span>

        <svg
          viewBox={`0 0 ${metrics.width} ${metrics.height}`}
          className="h-[34px] w-[180px] shrink-0 overflow-visible sm:w-[220px]"
          onMouseLeave={() => setHoverIdx(null)}
          role="img"
          aria-label="30 天稳妥底价走势折线图"
        >
          <defs>
            <linearGradient id="ferretSparkFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--qt-accent)" stopOpacity="0.16" />
              <stop offset="100%" stopColor="var(--qt-accent)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={metrics.areaPath} fill="url(#ferretSparkFill)" />
          <polyline
            fill="none"
            stroke="var(--qt-accent)"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={metrics.polyline}
          />
          <circle
            cx={activePoint.x}
            cy={activePoint.y}
            r="3"
            fill="var(--qt-accent)"
            stroke="var(--bg-surface-1)"
            strokeWidth="1.5"
          />
          {metrics.coords.map((pt, idx) => (
            <rect
              key={pt.date}
              x={pt.x - metrics.width / metrics.coords.length / 2}
              y={0}
              width={metrics.width / metrics.coords.length}
              height={metrics.height}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(idx)}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}
