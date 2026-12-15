import { sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/lib/db-client";
import { fxRates } from "@/db/schema";
import { startRun } from "./queue";

/**
 * Exchange rates from Frankfurter (European Central Bank reference rates, free, no key).
 * One call fetches the last 30 days, so a missed day fills itself in. Upserts on (date, base, quote).
 */
export const FX_BASE_URL = "https://api.frankfurter.dev/v1";
export const FX_QUOTES = ["INR", "EUR", "GBP", "JPY", "AED", "CNY"] as const;

const SeriesSchema = z.object({
  base: z.string(),
  rates: z.record(z.string(), z.record(z.string(), z.number().positive())),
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

export async function fetchFx(days = 30, now = new Date()): Promise<FxRow[]> {
  const start = new Date(now.getTime() - days * 86_400_000).toISOString().slice(0, 10);
  const url = `${FX_BASE_URL}/${start}..?from=USD&to=${FX_QUOTES.join(",")}`;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000), cache: "no-store" });
      if (!res.ok) throw new Error(`Frankfurter: HTTP ${res.status}`);
      return parseFxSeries(await res.json());
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 2000 * 2 ** (attempt - 1)));
    }
  }
  throw lastErr;
}

export async function runFxIngest(db: Db) {
  const run = await startRun(db, "fx");
  try {
    const rows = await fetchFx();
    if (rows.length) {
      await db.insert(fxRates).values(rows).onConflictDoUpdate({
        target: [fxRates.date, fxRates.base, fxRates.quote], set: { rate: sql`excluded.rate` },
      });
    }
    await run.finish("success", { rowsUpserted: rows.length, calls: 1 });
    return { ok: true, rows: rows.length };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    await run.finish("failed", { rowsUpserted: 0, calls: 1, error });
    return { ok: false, rows: 0, error };
  }
}
