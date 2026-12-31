"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { RelayProvider, SkuSummary } from "@ferret/core";
import { BrandIcon } from "./BrandIcons";
import { formatCny } from "@/lib/price";

interface CommandSearchProps {
  open: boolean;
  onClose: () => void;
  skus: SkuSummary[];
  relays: RelayProvider[];
  onPickSku: (skuId: string) => void;
  onOpenRelays: () => void;
  onOpenResets: () => void;
}

export function CommandSearch({
  open,
  onClose,
  skus,
  relays,
  onPickSku,
  onOpenRelays,
  onOpenResets,
}: CommandSearchProps) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === "Escape" && open) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const matchedSkus = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return skus.slice(0, 6);
    return skus.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.brandName.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q),
    );
  }, [skus, query]);

  const matchedRelays = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return relays.slice(0, 3);
    return relays.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.models.some((m) => m.toLowerCase().includes(q)),
    );
  }, [relays, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-20 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          borderColor: "var(--border-strong)",
          backgroundColor: "var(--bg-surface-1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 border-b px-4 py-3"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <Search className="h-4 w-4 text-[var(--ink-muted)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索 ChatGPT Plus、Claude Max、Cursor、API 中转或重置监控..."
            className="w-full bg-transparent text-sm text-[var(--ink-primary)] outline-none placeholder:text-[var(--ink-muted)]"
          />
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3">
          <div className="px-2 pb-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
            AI 订阅 SKU
          </div>
          <div className="space-y-1">
            {matchedSkus.map((sku) => (
              <button
                key={sku.id}
                type="button"
                onClick={() => {
                  onPickSku(sku.id);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-[var(--bg-surface-2)]"
              >
                <span className="flex items-center gap-2.5 text-[var(--ink-primary)]">
                  <BrandIcon brand={sku.brand} className="h-4 w-4 text-[var(--ink-secondary)]" />
                  <span className="font-medium">{sku.name}</span>
                </span>
                <span className="font-mono-num text-[var(--brand-glow)]">
                  最低 {formatCny(sku.minLandedCny)}
                </span>
              </button>
            ))}
          </div>

          {matchedRelays.length > 0 ? (
            <>
              <div className="mt-3 px-2 pb-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
                API 中转站
              </div>
              <div className="space-y-1">
                {matchedRelays.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      onOpenRelays();
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-[var(--bg-surface-2)]"
                  >
                    <span className="font-medium text-[var(--ink-primary)]">{r.name}</span>
                    <span className="font-mono-num text-[var(--ink-secondary)]">
                      ¥{r.cnyPerOfficialUsd.toFixed(2)}/$1 · {r.ttftMs}ms
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : null}

          <div className="mt-3 border-t pt-2" style={{ borderColor: "var(--border-subtle)" }}>
            <button
              type="button"
              onClick={() => {
                onOpenResets();
                onClose();
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--ink-primary)]"
            >
              <span>打开官方额度重置监控（Codex / Antigravity / Claude / Grok Bot）</span>
              <span className="font-mono-num text-[11px] text-[var(--status-ok)]">LIVE</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
