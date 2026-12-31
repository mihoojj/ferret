"use client";

import { useMemo, useState, type PointerEvent } from "react";

export interface SpreadPoint {
  id: string;
  /** Landed price in CNY. */
  price: number;
  merchantName: string;
}

interface PriceSpreadProps {
  /** Every in-stock quote; the axis stays put while filters change. */
  points: SpreadPoint[];
  /** Quotes that pass the current filters. The rest are dimmed and cannot be picked. */
  matchingIds: Set<string>;
  medianCny: number;
  officialCny: number;
  format: (cny: number) => string;
  onPick: (quoteId: string) => void;
}

/** Every in-stock quote as one tick on a price axis, with the official price as the reference. */
export function PriceSpread({
  points,
  matchingIds,
  medianCny,
  officialCny,
  format,
  onPick,
}: PriceSpreadProps) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const sorted = useMemo(() => [...points].sort((a, b) => a.price - b.price), [points]);
  if (sorted.length < 3) return null;

  const hasOfficial = officialCny > 0;
  const bottom = sorted[0]!.price;
  const top = sorted[sorted.length - 1]!.price;
  // In long lists a few extreme listings must not squeeze everything else into the left edge
  const axisTop =
    sorted.length < 20 ? top : sorted[Math.floor((sorted.length - 1) * 0.95)]!.price;
  const lo = hasOfficial ? Math.min(bottom, officialCny) : bottom;
  const hi = Math.max(axisTop, medianCny, hasOfficial ? officialCny : 0);
  if (hi <= lo) return null;
  const at = (v: number) => Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100));
  const medianAt = at(medianCny);
  const officialAt = at(officialCny);
  // Keep a label inside the axis: anchor it by its own left, center or right edge
  const anchor = (pos: number) => ({ left: `${pos}%`, transform: `translateX(-${pos}%)` });

  const nearest = (e: PointerEvent<HTMLDivElement>): SpreadPoint | null => {
    const box = e.currentTarget.getBoundingClientRect();
    const pos = ((e.clientX - box.left) / box.width) * 100;
    let best: SpreadPoint | null = null;
    for (const p of sorted) {
      if (!matchingIds.has(p.id)) continue;
      if (!best || Math.abs(at(p.price) - pos) < Math.abs(at(best.price) - pos)) best = p;
    }
    return best;
  };
  const hovered = sorted.find((p) => p.id === hoverId && matchingIds.has(p.id)) ?? null;

  return (
    <div
      role="img"
      aria-label={`${sorted.length} 条有货报价，最低 ${format(bottom)}，中位 ${format(medianCny)}，最高 ${format(top)}${
        hasOfficial ? `，官方美区 ${format(officialCny)}` : ""
      }`}
      className="w-full text-xs text-[var(--ink-muted)]"
    >
      <div
        className="cursor-pointer touch-pan-y select-none"
        onPointerMove={(e) => setHoverId(nearest(e)?.id ?? null)}
        onPointerLeave={() => setHoverId(null)}
        onPointerCancel={() => setHoverId(null)}
        onClick={() => hovered && onPick(hovered.id)}
      >
        <div className="relative h-5">
          {hovered ? (
            <span
              className="absolute max-w-full truncate text-[var(--ink-primary)]"
              style={anchor(at(hovered.price))}
            >
              {hovered.merchantName}{" "}
              <span className="font-num font-semibold">{format(hovered.price)}</span>
            </span>
          ) : (
            <span className="absolute whitespace-nowrap" style={anchor(medianAt)}>
              市场中位{" "}
              <span className="font-num text-[var(--ink-primary)]">{format(medianCny)}</span>
            </span>
          )}
        </div>
        <div className="relative h-8">
          <span className="absolute inset-x-0 bottom-0 h-px bg-[var(--border-strong)]" />
          {sorted.map((p, i) => {
            const matches = matchingIds.has(p.id);
            const strong = p === hovered || (i === 0 && matches);
            return (
              <span
                key={p.id}
                className="absolute bottom-0 w-[2px] -translate-x-1/2 rounded-t-full transition-[height,opacity] duration-150"
                style={{
                  left: `${at(p.price)}%`,
                  height: strong ? "100%" : "56%",
                  opacity: strong ? 1 : matches ? 0.42 : 0.1,
                  backgroundColor:
                    p === hovered
                      ? "var(--ink-primary)"
                      : !hasOfficial || p.price < officialCny
                        ? "var(--qt-accent)"
                        : "var(--ink-muted)",
                }}
              />
            );
          })}
          {!hovered ? (
            <span
              className="absolute top-0 bottom-0 w-px -translate-x-1/2 bg-[var(--ink-secondary)]"
              style={{ left: `${medianAt}%` }}
            />
          ) : null}
          {hasOfficial ? (
            <span
              className="absolute top-1.5 -bottom-1.5 -translate-x-1/2 border-l border-dashed border-[var(--ink-primary)]"
              style={{ left: `${officialAt}%` }}
            />
          ) : null}
        </div>
      </div>
      <div className="relative mt-2 h-4">
        {hasOfficial ? (
          <span className="absolute whitespace-nowrap" style={anchor(officialAt)}>
            官方美区{" "}
            <span className="font-num text-[var(--ink-primary)]">{format(officialCny)}</span>
          </span>
        ) : null}
        {!hasOfficial || officialAt < 62 ? (
          <span className="absolute right-0 whitespace-nowrap">最高 {format(top)}</span>
        ) : null}
      </div>
    </div>
  );
}
