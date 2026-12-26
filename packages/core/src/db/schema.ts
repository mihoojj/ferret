import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Drizzle ORM SQLite Schema (default zero-config single-container storage).
 * Clean relational layout designed for effortless Postgres migration when scaling.
 */
export const merchants = sqliteTable("merchants", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  siteUrl: text("site_url").notNull(),
  platform: text("platform").notNull(),
  feedUrl: text("feed_url"),
  salesCount: integer("sales_count").notNull().default(0),
  defaultFeeRate: real("default_fee_rate").notNull().default(0),
  verifiedAt: text("verified_at").notNull(),
});

export const skus = sqliteTable("skus", {
  id: text("id").primaryKey(),
  brand: text("brand").notNull(),
  brandName: text("brand_name").notNull(),
  categoryGroup: text("category_group").notNull(),
  name: text("name").notNull(),
  shortName: text("short_name").notNull(),
  officialUsd: real("official_usd").notNull(),
  billingCycle: text("billing_cycle").notNull(),
});

export const quotes = sqliteTable("quotes", {
  id: text("id").primaryKey(),
  skuId: text("sku_id")
    .notNull()
    .references(() => skus.id),
  merchantId: text("merchant_id")
    .notNull()
    .references(() => merchants.id),
  title: text("title").notNull(),
  rawPriceCny: real("raw_price_cny").notNull(),
  paymentFeeRate: real("payment_fee_rate").notNull().default(0),
  landedPriceCny: real("landed_price_cny").notNull(),
  stock: integer("stock").notNull().default(0),
  requiresPassword: integer("requires_password", { mode: "boolean" }).notNull().default(false),
  firstLoginOnly: integer("first_login_only", { mode: "boolean" }).notNull().default(false),
  isAnomalyLow: integer("is_anomaly_low", { mode: "boolean" }).notNull().default(false),
  verifiedAt: text("verified_at").notNull(),
});

export const relays = sqliteTable("relays", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  siteUrl: text("site_url").notNull(),
  tier: text("tier").notNull(),
  cnyPerOfficialUsd: real("cny_per_official_usd").notNull(),
  ttftMs: integer("ttft_ms").notNull(),
  uptime24h: real("uptime_24h").notNull(),
  modelsJson: text("models_json").notNull(),
  verifiedAt: text("verified_at").notNull(),
});

export const resetEvents = sqliteTable("reset_events", {
  id: text("id").primaryKey(),
  platform: text("platform").notNull(),
  type: text("type").notNull(),
  label: text("label").notNull(),
  status: text("status").notNull(),
  occurredOn: text("occurred_on"),
  payloadJson: text("payload_json").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const priceHistory = sqliteTable("price_history", {
  id: text("id").primaryKey(), // `${skuId}:${YYYY-MM-DD}`
  skuId: text("sku_id")
    .notNull()
    .references(() => skus.id),
  date: text("date").notNull(),
  minCny: real("min_cny").notNull(),
  safeMinCny: real("safe_min_cny").notNull(),
  medianCny: real("median_cny").notNull(),
});

export const relayProbes = sqliteTable("relay_probes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  relayId: text("relay_id")
    .notNull()
    .references(() => relays.id),
  ok: integer("ok", { mode: "boolean" }).notNull(),
  ttftMs: integer("ttft_ms").notNull(),
  statusCode: integer("status_code"),
  checkedAt: text("checked_at").notNull(),
});
