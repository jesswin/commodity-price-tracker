import { sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/lib/db-client";
import { fxRates } from "@/db/schema";
import { startRun } from "./queue";

/**
 * Exchange rates, both documented free APIs without a key, stored as USD → quote per day.
 *
 * 1. Frankfurter: European Central Bank reference rates for ~30 major currencies, with full daily
 *    history. The first run backfills from FX_HISTORY_FROM so yearly figures can use that year's
 *    average rate; later runs fetch the last 30 days, so a missed day fills itself in.
 * 2. ExchangeRate-API (open access, attribution required): today's rate for every other currency
 *    (AED, SAR, BDT, VND …). One call a day; the history builds up from the day we start.
 *
 * Upserts on (date, base, quote), so reruns are harmless.
 */
export const FX_BASE_URL = "https://api.frankfurter.dev/v1";
export const FX_OPEN_URL = "https://open.er-api.com/v6/latest/USD";
export const FX_HISTORY_FROM = "2015-01-01";
/** The currencies the ECB publishes today (Frankfurter /currencies). Everything else comes from ExchangeRate-API. */
export const ECB_CURRENCIES = new Set(["AUD", "BRL", "CAD", "CHF", "CNY", "CZK", "DKK", "EUR", "GBP", "HKD", "HUF", "IDR", "ILS", "INR",
  "ISK", "JPY", "KRW", "MXN", "MYR", "NOK", "NZD", "PHP", "PLN", "RON", "SEK", "SGD", "THB", "TRY", "USD", "ZAR"]);

const SeriesSchema = z.object({
  base: z.string(),
  rates: z.record(z.string(), z.record(z.string(), z.number().positive())),
});

const OpenSchema = z.object({
  result: z.literal("success"),
  base_code: z.literal("USD"),
  time_last_update_unix: z.number(),
  rates: z.record(z.string(), z.number().positive()),
});

export type FxRow = { date: string; base: string; quote: string; rate: number };

/** Parses a Frankfurter time-series response ({base, rates: {date: {quote: rate}}}). */
export function parseFxSeries(raw: unknown): FxRow[] {
  const p = SeriesSchema.parse(raw);
  const out: FxRow[] = [];
  for (const [date, quotes] of Object.entries(p.rates)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    for (const [quote, rate] of Object.entries(quotes)) out.push({ date, base: p.base, quote, rate });
  }
  return out;
}

/** Parses an ExchangeRate-API open response, skipping the currencies the ECB already covers. */
export function parseFxOpen(raw: unknown, skip: Set<string>): FxRow[] {
  const p = OpenSchema.parse(raw);
  const date = new Date(p.time_last_update_unix * 1000).toISOString().slice(0, 10);
  return Object.entries(p.rates)
    .filter(([q]) => /^[A-Z]{3}$/.test(q) && q !== "USD" && !skip.has(q))
    .map(([quote, rate]) => ({ date, base: "USD", quote, rate }));
}

async function getJson(url: string, label: string): Promise<unknown> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000), cache: "no-store" });
      if (!res.ok) throw new Error(`${label}: HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 2000 * 2 ** (attempt - 1)));
    }
  }
  throw lastErr;
}

export async function fetchFx(start: string): Promise<FxRow[]> {
  return parseFxSeries(await getJson(`${FX_BASE_URL}/${start}..?from=USD`, "Frankfurter"));
}

async function upsert(db: Db, rows: FxRow[]) {
  for (let i = 0; i < rows.length; i += 5000) {
    await db.insert(fxRates).values(rows.slice(i, i + 5000)).onConflictDoUpdate({
      target: [fxRates.date, fxRates.base, fxRates.quote], set: { rate: sql`excluded.rate` },
    });
  }
}

export async function runFxIngest(db: Db, now = new Date()) {
  const run = await startRun(db, "fx");
  let calls = 0, total = 0;
  try {
    // Backfill once; after that, a rolling 30-day window.
    const [first] = (await db.execute(sql`select min(date)::text as d from fx_rates where base = 'USD' and quote = 'EUR'`)) as unknown as { d: string | null }[];
    const start = first?.d && first.d <= "2015-01-05" ? new Date(now.getTime() - 30 * 86_400_000).toISOString().slice(0, 10) : FX_HISTORY_FROM;
    calls++;
    const ecb = await fetchFx(start);
    await upsert(db, ecb);
    total += ecb.length;

    // Every other currency, today's rate. A failure here keeps the ECB rows.
    let openError: string | null = null;
    try {
      calls++;
      const open = parseFxOpen(await getJson(FX_OPEN_URL, "ExchangeRate-API"), ECB_CURRENCIES);
      await upsert(db, open);
      total += open.length;
    } catch (err) {
      openError = err instanceof Error ? err.message : String(err);
    }
    await run.finish(openError ? "partial" : "success", { rowsUpserted: total, calls, error: openError ?? undefined });
    return { ok: true, rows: total };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    await run.finish("failed", { rowsUpserted: total, calls, error });
    return { ok: false, rows: total, error };
  }
}
