import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const states = pgTable("states", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
});

export const districts = pgTable(
  "districts",
  {
    id: serial("id").primaryKey(),
    stateId: integer("state_id")
      .notNull()
      .references(() => states.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
  },
  (t) => [uniqueIndex("districts_state_slug_uq").on(t.stateId, t.slug)],
);

export const markets = pgTable(
  "markets",
  {
    id: serial("id").primaryKey(),
    districtId: integer("district_id")
      .notNull()
      .references(() => districts.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
  },
  (t) => [uniqueIndex("markets_district_slug_uq").on(t.districtId, t.slug)],
);

export const commodities = pgTable("commodities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  category: text("category").notNull().default("Other"),
});

export const prices = pgTable(
  "prices",
  {
    id: serial("id").primaryKey(),
    marketId: integer("market_id")
      .notNull()
      .references(() => markets.id, { onDelete: "cascade" }),
    commodityId: integer("commodity_id")
      .notNull()
      .references(() => commodities.id, { onDelete: "cascade" }),
    variety: text("variety").notNull().default(""),
    grade: text("grade").notNull().default(""),
    arrivalDate: date("arrival_date", { mode: "string" }).notNull(),
    // ₹ per quintal (100 kg), as published by AGMARKNET.
    minPrice: doublePrecision("min_price").notNull(),
    maxPrice: doublePrecision("max_price").notNull(),
    modalPrice: doublePrecision("modal_price").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("prices_natural_key_uq").on(
      t.marketId,
      t.commodityId,
      t.variety,
      t.grade,
      t.arrivalDate,
    ),
    index("prices_arrival_date_idx").on(t.arrivalDate),
    index("prices_commodity_date_idx").on(t.commodityId, t.arrivalDate),
    index("prices_market_date_idx").on(t.marketId, t.arrivalDate),
  ],
);

// One row per ingestion attempt: powers "last updated" and makes failures visible.
export const ingestRuns = pgTable("ingest_runs", {
  id: serial("id").primaryKey(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  status: text("status").notNull(), // running | success | failed
  resourceId: text("resource_id").notNull(),
  apiTotal: integer("api_total"),
  fetched: integer("fetched").notNull().default(0),
  inserted: integer("inserted").notNull().default(0),
  updated: integer("updated").notNull().default(0),
  unchanged: integer("unchanged").notNull().default(0),
  skipped: integer("skipped").notNull().default(0),
  error: text("error"),
});

// =============================================================================================
// Export / import intelligence (EXIM). Trade data comes from documented APIs only (UN Comtrade
// in Phase 1); nothing is scraped. All writes are upserts, so every job can be re-run safely.

/** HS product codes we track. `tracked` marks the seed scope that the ingestion jobs fetch. */
export const hsCodes = pgTable(
  "hs_codes",
  {
    code: text("code").primaryKey(), // "1202", "120241"
    level: integer("level").notNull(), // 2 | 4 | 6 | 8
    parentCode: text("parent_code"),
    description: text("description").notNull(), // official HS text
    name: text("name"), // short plain-language name, e.g. "Groundnuts"
    keywords: text("keywords").array().notNull().default([]), // English + common Hindi names
    agmarknetCommodity: text("agmarknet_commodity"), // commodities.slug of the matching mandi commodity
    tracked: boolean("tracked").notNull().default(false),
  },
  (t) => [index("hs_codes_parent_idx").on(t.parentCode)],
);

/** Countries and Comtrade areas. Codes come from Comtrade's reference files, never hard-coded. */
export const countries = pgTable("countries", {
  iso3: text("iso3").primaryKey(), // ISO 3166 alpha-3, or Comtrade's own code for areas ("WLD" = World, "S19"…)
  iso2: text("iso2"),
  name: text("name").notNull(),
  region: text("region"),
  comtradeCode: integer("comtrade_code").notNull().unique(),
  isoNumeric: text("iso_numeric"), // "392": WITS (tariffs) uses ISO numeric codes
  isGroup: boolean("is_group").notNull().default(false), // World, EU, "Areas nes"… never ranked as a market
});

export const tradeFlows = pgTable(
  "trade_flows",
  {
    id: serial("id").primaryKey(),
    reporterIso3: text("reporter_iso3").notNull(),
    partnerIso3: text("partner_iso3").notNull(), // "WLD" = World
    hsCode: text("hs_code").notNull(),
    flow: text("flow").notNull(), // export | import
    freq: text("freq").notNull(), // A | M
    period: text("period").notNull(), // "2023" or "202301"
    valueUsd: doublePrecision("value_usd").notNull(), // as reported: imports CIF, exports FOB
    qty: doublePrecision("qty"),
    qtyUnit: text("qty_unit"),
    netWeightKg: doublePrecision("net_weight_kg"),
    source: text("source").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("trade_flows_natural_key_uq").on(t.reporterIso3, t.partnerIso3, t.hsCode, t.flow, t.freq, t.period, t.source),
    index("trade_flows_hs_flow_idx").on(t.hsCode, t.flow, t.freq, t.period),
    index("trade_flows_partner_idx").on(t.partnerIso3, t.hsCode),
  ],
);

/**
 * Duty Check. Source: WITS (UNCTAD TRAINS) only. One row per importer × exporter × HS6 × year.
 * rate_pct is the simple average of the ad-valorem national tariff lines under the HS6 code;
 * na_lines counts lines with no ad-valorem rate (specific duties, e.g. "₹/kg"), which the average leaves out.
 */
export const tariffs = pgTable(
  "tariffs",
  {
    id: serial("id").primaryKey(),
    importerIso3: text("importer_iso3").notNull(),
    exporterIso3: text("exporter_iso3").notNull(), // "MFN" (applies to all WTO members) or "IND"
    hs6: text("hs6").notNull(),
    ratePct: doublePrecision("rate_pct").notNull(),
    tariffType: text("tariff_type").notNull(), // MFN | PREF
    year: integer("year").notNull(),
    source: text("source").notNull(),
    minRatePct: doublePrecision("min_rate_pct"),
    maxRatePct: doublePrecision("max_rate_pct"),
    lines: integer("lines"),
    naLines: integer("na_lines"),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("tariffs_natural_key_uq").on(t.importerIso3, t.exporterIso3, t.hs6, t.tariffType, t.year, t.source)],
);

/** Phase 2 (Profit Calculator). */
export const fxRates = pgTable(
  "fx_rates",
  {
    date: date("date", { mode: "string" }).notNull(),
    base: text("base").notNull(),
    quote: text("quote").notNull(),
    rate: doublePrecision("rate").notNull(),
  },
  (t) => [primaryKey({ columns: [t.date, t.base, t.quote] })],
);

/**
 * Phase 3 (compliance checklist). Seeded from lib/exim/compliance-seed.ts, editable in /admin.
 * A row applies to every HS code starting with hs_prefix ("" = every product) and to country_iso3
 * (null = every destination). Seeding never overwrites a row edited in admin (on conflict do nothing).
 */
export const complianceRequirements = pgTable(
  "compliance_requirements",
  {
    id: serial("id").primaryKey(),
    hsPrefix: text("hs_prefix").notNull(),
    countryIso3: text("country_iso3"), // null = all destinations
    docName: text("doc_name").notNull(),
    authority: text("authority").notNull(),
    link: text("link"),
    notes: text("notes"),
    sortOrder: integer("sort_order").notNull().default(100),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("compliance_requirements_uq").on(t.hsPrefix, t.countryIso3, t.docName).nullsNotDistinct()],
);

/**
 * Phase 3 email alerts. No accounts: a subscriber is an email address that has clicked a
 * confirmation link. `token` opens their manage/unsubscribe page and goes in every email.
 */
export const alertSubscribers = pgTable("alert_subscribers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  token: text("token").notNull().unique(),
  locale: text("locale").notNull().default("en"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  /** Throttles confirmation emails (one per few minutes, a few per day) so the form can't spam an inbox. */
  lastMailAt: timestamp("last_mail_at", { withTimezone: true }),
  mailsToday: integer("mails_today").notNull().default(0),
});

/**
 * One watched product (optionally × destination) per subscriber. Active once confirmed.
 * last_* hold what the subscriber was last told about, so the alerts job only mails real changes.
 */
export const eximWatchlists = pgTable(
  "watchlists",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull(), // alert_subscribers.id (text, kept for future accounts)
    hsCode: text("hs_code").notNull(),
    countryIso3: text("country_iso3"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    confirmToken: text("confirm_token").unique(),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    lastPeriod: text("last_period"),
    lastTariffSig: text("last_tariff_sig"),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
  },
  (t) => [unique("watchlists_user_hs_country_uq").on(t.userId, t.hsCode, t.countryIso3).nullsNotDistinct()],
);

/** One row per run of any EXIM ingestion job (the mandi job keeps its own ingest_runs). */
export const ingestionRuns = pgTable("ingestion_runs", {
  id: serial("id").primaryKey(),
  source: text("source").notNull(), // comtrade | wits | fx | tradestat | alerts
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  status: text("status").notNull(), // running | success | partial | failed
  rowsUpserted: integer("rows_upserted").notNull().default(0),
  calls: integer("calls").notNull().default(0),
  error: text("error"),
});

/**
 * Planned API calls. Jobs plan their calls here, then work through them within the daily API
 * budget; anything left over is picked up by the next run (resume support).
 */
export const tradeFetchQueue = pgTable(
  "trade_fetch_queue",
  {
    id: serial("id").primaryKey(),
    source: text("source").notNull(),
    taskKey: text("task_key").notNull(), // stable hash of the params: re-planning never duplicates a call
    params: jsonb("params").notNull(),
    priority: integer("priority").notNull().default(100), // lower runs first
    status: text("status").notNull().default("pending"), // pending | done | failed | split
    attempts: integer("attempts").notNull().default(0),
    rows: integer("rows"),
    lastError: text("last_error"),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("trade_fetch_queue_key_uq").on(t.source, t.taskKey),
    index("trade_fetch_queue_pick_idx").on(t.status, t.priority, t.nextAttemptAt),
  ],
);
