import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { PriceHistoryPoint, RelayProvider, SkuItem } from "@ferret/core";
import type { RelayProbeOutcome } from "../adapters/relay-probe.js";

/**
 * Zero-native-build SQLite persistence store powered by Node 22 built-in `node:sqlite`.
 * Schema matches `packages/core/src/db/schema.ts` for seamless Drizzle / Postgres parity.
 */
export class FerretSqliteStore {
  private db: DatabaseSync;
  public readonly dbPath: string;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
    mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.init();
  }

  private init(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = OFF;

      CREATE TABLE IF NOT EXISTS merchants (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        site_url TEXT NOT NULL,
        platform TEXT NOT NULL,
        feed_url TEXT,
        sales_count INTEGER NOT NULL DEFAULT 0,
        default_fee_rate REAL NOT NULL DEFAULT 0,
        verified_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS skus (
        id TEXT PRIMARY KEY,
        brand TEXT NOT NULL,
        brand_name TEXT NOT NULL,
        category_group TEXT NOT NULL,
        name TEXT NOT NULL,
        short_name TEXT NOT NULL,
        official_usd REAL NOT NULL,
        billing_cycle TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS quotes (
        id TEXT PRIMARY KEY,
        sku_id TEXT NOT NULL,
        merchant_id TEXT NOT NULL,
        title TEXT NOT NULL,
        raw_price_cny REAL NOT NULL,
        payment_fee_rate REAL NOT NULL DEFAULT 0,
        landed_price_cny REAL NOT NULL,
        stock INTEGER NOT NULL DEFAULT 0,
        requires_password INTEGER NOT NULL DEFAULT 0,
        first_login_only INTEGER NOT NULL DEFAULT 0,
        is_anomaly_low INTEGER NOT NULL DEFAULT 0,
        verified_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS relays (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        site_url TEXT NOT NULL,
        tier TEXT NOT NULL,
        cny_per_official_usd REAL NOT NULL,
        ttft_ms INTEGER NOT NULL,
        uptime_24h REAL NOT NULL,
        models_json TEXT NOT NULL,
        verified_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS price_history (
        id TEXT PRIMARY KEY,
        sku_id TEXT NOT NULL,
        date TEXT NOT NULL,
        min_cny REAL NOT NULL,
        safe_min_cny REAL NOT NULL,
        median_cny REAL NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_price_history_sku_date
        ON price_history(sku_id, date);

      CREATE TABLE IF NOT EXISTS relay_probes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        relay_id TEXT NOT NULL,
        ok INTEGER NOT NULL,
        ttft_ms INTEGER NOT NULL,
        status_code INTEGER,
        checked_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_relay_probes_relay_checked
        ON relay_probes(relay_id, checked_at);

      CREATE TABLE IF NOT EXISTS sync_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        generated_at TEXT NOT NULL,
        fx_usd_cny REAL NOT NULL,
        fx_source TEXT NOT NULL,
        live_merchants INTEGER NOT NULL DEFAULT 0,
        live_relays INTEGER NOT NULL DEFAULT 0
      );
    `);
  }

  public upsertCatalogSnapshot(skus: SkuItem[], relays: RelayProvider[], nowIso: string): void {
    const upsertSku = this.db.prepare(`
      INSERT INTO skus (id, brand, brand_name, category_group, name, short_name, official_usd, billing_cycle)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        brand = excluded.brand,
        brand_name = excluded.brand_name,
        category_group = excluded.category_group,
        name = excluded.name,
        short_name = excluded.short_name,
        official_usd = excluded.official_usd,
        billing_cycle = excluded.billing_cycle
    `);

    const upsertMerchant = this.db.prepare(`
      INSERT INTO merchants (id, name, site_url, platform, sales_count, default_fee_rate, verified_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        site_url = excluded.site_url,
        platform = excluded.platform,
        sales_count = excluded.sales_count,
        default_fee_rate = excluded.default_fee_rate,
        verified_at = excluded.verified_at
    `);

    const upsertQuote = this.db.prepare(`
      INSERT INTO quotes (
        id, sku_id, merchant_id, title, raw_price_cny, payment_fee_rate,
        landed_price_cny, stock, requires_password, first_login_only, is_anomaly_low, verified_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        raw_price_cny = excluded.raw_price_cny,
        payment_fee_rate = excluded.payment_fee_rate,
        landed_price_cny = excluded.landed_price_cny,
        stock = excluded.stock,
        requires_password = excluded.requires_password,
        first_login_only = excluded.first_login_only,
        is_anomaly_low = excluded.is_anomaly_low,
        verified_at = excluded.verified_at
    `);

    const upsertRelay = this.db.prepare(`
      INSERT INTO relays (id, name, site_url, tier, cny_per_official_usd, ttft_ms, uptime_24h, models_json, verified_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        site_url = excluded.site_url,
        tier = excluded.tier,
        cny_per_official_usd = excluded.cny_per_official_usd,
        ttft_ms = excluded.ttft_ms,
        uptime_24h = excluded.uptime_24h,
        models_json = excluded.models_json,
        verified_at = excluded.verified_at
    `);

    const upsertHistory = this.db.prepare(`
      INSERT INTO price_history (id, sku_id, date, min_cny, safe_min_cny, median_cny)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        min_cny = excluded.min_cny,
        safe_min_cny = excluded.safe_min_cny,
        median_cny = excluded.median_cny
    `);

    this.db.exec("BEGIN");
    try {
      for (const sku of skus) {
        upsertSku.run(
          sku.id,
          sku.brand,
          sku.brandName,
          sku.categoryGroup,
          sku.name,
          sku.shortName,
          sku.officialUsd,
          sku.billingCycle,
        );

        for (const q of sku.quotes) {
          upsertMerchant.run(
            q.merchantId,
            q.merchantName,
            q.merchantUrl,
            q.merchantPlatform,
            q.merchantSales,
            q.paymentFeeRate,
            nowIso,
          );
          upsertQuote.run(
            q.id,
            sku.id,
            q.merchantId,
            q.title,
            q.rawPriceCny,
            q.paymentFeeRate,
            q.landedPriceCny,
            q.stock,
            q.requiresPassword ? 1 : 0,
            q.firstLoginOnly ? 1 : 0,
            q.isAnomalyLow ? 1 : 0,
            nowIso,
          );
        }

        // Seed baseline 30d history once if table has fewer than 5 points for this SKU, then always record today
        const existingCount = this.countHistoryPoints(sku.id);
        if (existingCount < 5 && sku.priceHistory30d) {
          for (const pt of sku.priceHistory30d) {
            upsertHistory.run(
              `${sku.id}:${pt.date}`,
              sku.id,
              pt.date,
              pt.minCny,
              pt.safeMinCny,
              pt.medianCny,
            );
          }
        }
        const today = nowIso.slice(0, 10);
        upsertHistory.run(
          `${sku.id}:${today}`,
          sku.id,
          today,
          sku.minLandedCny,
          sku.minSafeLandedCny,
          sku.medianLandedCny,
        );
      }

      for (const r of relays) {
        upsertRelay.run(
          r.id,
          r.name,
          r.siteUrl,
          r.tier,
          r.cnyPerOfficialUsd,
          r.ttftMs,
          r.uptime24h,
          JSON.stringify(r.models),
          nowIso,
        );
      }

      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }

  public recordRelayProbe(outcome: RelayProbeOutcome): void {
    const stmt = this.db.prepare(`
      INSERT INTO relay_probes (relay_id, ok, ttft_ms, status_code, checked_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(
      outcome.relayId,
      outcome.ok ? 1 : 0,
      outcome.ttftMs,
      outcome.statusCode,
      outcome.checkedAt,
    );
  }

  public getRelay24hStats(relayId: string): { uptime24h: number; avgTtftMs: number; samples: number } {
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const row = this.db
      .prepare(
        `
        SELECT
          COUNT(*) AS total,
          SUM(ok) AS ok_count,
          AVG(ttft_ms) AS avg_ttft
        FROM relay_probes
        WHERE relay_id = ? AND checked_at >= ?
      `,
      )
      .get(relayId, since) as
      | { total?: number; ok_count?: number; avg_ttft?: number }
      | undefined;

    const total = Number(row?.total ?? 0);
    if (total === 0) {
      return { uptime24h: 100, avgTtftMs: 0, samples: 0 };
    }
    const okCount = Number(row?.ok_count ?? 0);
    return {
      uptime24h: Math.round((okCount / total) * 1000) / 10,
      avgTtftMs: Math.round(Number(row?.avg_ttft ?? 0)),
      samples: total,
    };
  }

  private countHistoryPoints(skuId: string): number {
    const row = this.db
      .prepare(`SELECT COUNT(*) AS cnt FROM price_history WHERE sku_id = ?`)
      .get(skuId) as { cnt?: number } | undefined;
    return Number(row?.cnt ?? 0);
  }

  public getPriceHistory30d(skuId: string): PriceHistoryPoint[] {
    const rows = this.db
      .prepare(
        `
        SELECT date, min_cny, safe_min_cny, median_cny
        FROM price_history
        WHERE sku_id = ?
        ORDER BY date DESC
        LIMIT 30
      `,
      )
      .all(skuId) as Array<{
      date: string;
      min_cny: number;
      safe_min_cny: number;
      median_cny: number;
    }>;

    return rows
      .reverse()
      .map((r) => ({
        date: r.date,
        minCny: r.min_cny,
        safeMinCny: r.safe_min_cny,
        medianCny: r.median_cny,
      }));
  }

  public recordSyncRun(params: {
    generatedAt: string;
    fxUsdCny: number;
    fxSource: string;
    liveMerchants: number;
    liveRelays: number;
  }): void {
    this.db
      .prepare(
        `
        INSERT INTO sync_runs (generated_at, fx_usd_cny, fx_source, live_merchants, live_relays)
        VALUES (?, ?, ?, ?, ?)
      `,
      )
      .run(
        params.generatedAt,
        params.fxUsdCny,
        params.fxSource,
        params.liveMerchants,
        params.liveRelays,
      );
  }

  public close(): void {
    this.db.close();
  }
}
