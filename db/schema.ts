import {
  date,
  doublePrecision,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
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
