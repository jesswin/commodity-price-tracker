import { sql } from "drizzle-orm";
import type { Db } from "@/lib/db-client";
import { tariffs } from "@/db/schema";
import { callsToday, chunk, claim, enqueue, markDone, markFailed, pendingCount, refresh, startRun } from "./queue";
import { fetchWits, PARTNER_ALL, PARTNER_INDIA, WITS_MAX_PRODUCTS, WITS_SPACING_MS, WitsError, type WitsQuery, type WitsRate } from "./wits";

/**
 * Tariffs from WITS (the only tariff source). For each product group, the biggest importers get their
 * MFN rate for every 6-digit code (partner "000"), and then, at lower priority, any India-specific
 * preferential rate (partner "356"; WITS has none for most pairs, which is a cheap "no records").
 * Tariff schedules change about once a year, so finished calls are refreshed after 180 days.
 */

export const SOURCE = "wits";
const DAILY_CALL_LIMIT = 800; // WITS publishes no limit; stay polite
const TOP_IMPORTERS = 25;
const MAX_ATTEMPTS = 5;

type Params = WitsQuery;

export function tariffYears(now = new Date()) {
  const end = now.getUTCFullYear();
  return { startYear: end - 6, endYear: end };
}

/** importer ISO numeric → the 6-digit codes we want duties for (children of product groups it's a big buyer of). */
async function targets(db: Db): Promise<Map<string, string[]>> {
  const rows = await db.execute<{ iso_numeric: string; hs6: string }>(sql`
    with latest as (
      select hs_code, max(period) as period from trade_flows
      where freq = 'A' and flow = 'import' and partner_iso3 = 'WLD' and length(hs_code) = 4 group by hs_code
    ), ranked as (
      select f.hs_code, c.iso_numeric, row_number() over (partition by f.hs_code order by f.value_usd desc) as rnk
      from trade_flows f join latest l on l.hs_code = f.hs_code and l.period::int - 1 = f.period::int
      join countries c on c.iso3 = f.reporter_iso3 and not c.is_group and c.iso_numeric is not null
      where f.freq = 'A' and f.flow = 'import' and f.partner_iso3 = 'WLD' and f.reporter_iso3 <> 'IND'
    )
    select r.iso_numeric, h.code as hs6 from ranked r join hs_codes h on h.parent_code = r.hs_code and h.level = 6 and h.tracked
    where r.rnk <= ${TOP_IMPORTERS} order by r.iso_numeric, h.code`);
  const out = new Map<string, string[]>();
  for (const r of rows) out.set(r.iso_numeric, [...(out.get(r.iso_numeric) ?? []), r.hs6]);
  return out;
}

export function planTariffTasks(byReporter: Map<string, string[]>, now = new Date()) {
  const { startYear, endYear } = tariffYears(now);
  const tasks: { params: Params; priority: number }[] = [];
  for (const [partner, priority] of [[PARTNER_ALL, 10], [PARTNER_INDIA, 50]] as const)
    for (const [reporter, codes] of byReporter)
      for (const products of chunk(codes, WITS_MAX_PRODUCTS))
        tasks.push({ params: { reporter, partner, products, startYear, endYear }, priority });
  return tasks;
}

async function upsertRates(db: Db, rates: WitsRate[], numericToIso3: Map<string, string>) {
  const rows = rates.flatMap((r) => {
    const importerIso3 = numericToIso3.get(r.reporter);
    if (!importerIso3) return [];
    return [{
      importerIso3, exporterIso3: r.partner === PARTNER_ALL ? "MFN" : r.partner === PARTNER_INDIA ? "IND" : r.partner,
      hs6: r.hs6, ratePct: r.ratePct, tariffType: r.tariffType, year: r.year, source: SOURCE,
      minRatePct: r.minRatePct, maxRatePct: r.maxRatePct, lines: r.lines, naLines: r.naLines,
    }];
  });
  for (const part of chunk(rows, 1000)) {
    await db.insert(tariffs).values(part).onConflictDoUpdate({
      target: [tariffs.importerIso3, tariffs.exporterIso3, tariffs.hs6, tariffs.tariffType, tariffs.year, tariffs.source],
      set: {
        ratePct: sql`excluded.rate_pct`, minRatePct: sql`excluded.min_rate_pct`, maxRatePct: sql`excluded.max_rate_pct`,
        lines: sql`excluded.lines`, naLines: sql`excluded.na_lines`, fetchedAt: sql`now()`,
      },
    });
  }
  return rows.length;
}

export type TariffIngestSummary = {
  ok: boolean; status: string; runId: number; planned: number; calls: number; rowsUpserted: number;
  failed: number; pending: number; durationMs: number; error?: string;
};

export async function runTariffIngest(db: Db, opts: { budgetMs?: number; maxCalls?: number; log?: (m: string) => void } = {}): Promise<TariffIngestSummary> {
  const started = Date.now();
  const log = opts.log ?? (() => {});
  const run = await startRun(db, SOURCE);
  let calls = 0, rowsUpserted = 0, failed = 0, planned = 0;
  const errors: string[] = [];
  const finish = async (status: string, error?: string) => {
    await run.finish(status, { rowsUpserted, calls, error });
    return { ok: status !== "failed", status, runId: run.id, planned, calls, rowsUpserted, failed, pending: await pendingCount(db, SOURCE), durationMs: Date.now() - started, error };
  };

  try {
    const byReporter = await targets(db);
    if (byReporter.size === 0) return finish("skipped", "no trade data yet: run the Comtrade ingest first");
    planned = await enqueue(db, SOURCE, planTariffTasks(byReporter));
    await refresh(db, SOURCE, 180);
    const map = await db.execute<{ iso_numeric: string; iso3: string }>(sql`select iso_numeric, iso3 from countries where iso_numeric is not null`);
    const numericToIso3 = new Map(map.map((r) => [r.iso_numeric, r.iso3]));

    const maxCalls = Math.min(DAILY_CALL_LIMIT - (await callsToday(db, SOURCE)), opts.maxCalls ?? Infinity);
    if (maxCalls <= 0) return finish("skipped", "daily WITS call budget used up");

    let lastCall = 0;
    while (calls < maxCalls && Date.now() - started < (opts.budgetMs ?? Infinity)) {
      const task = await claim<Params>(db, SOURCE);
      if (!task) break;
      const wait = lastCall + WITS_SPACING_MS - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      lastCall = Date.now();
      calls++;
      const p = task.params;
      const label = `${p.reporter}→${p.partner} ${p.products.length} codes`;
      try {
        const rates = await fetchWits(p);
        const n = await upsertRates(db, rates, numericToIso3);
        rowsUpserted += n;
        await markDone(db, task.id, "done", rates.length);
        log(`✓ ${label}: ${n} rates`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        // Too large for one URL: split the product list.
        if (err instanceof WitsError && (err.status === 400 || err.status === 413) && p.products.length > 1) {
          const h = Math.ceil(p.products.length / 2);
          await enqueue(db, SOURCE, [p.products.slice(0, h), p.products.slice(h)].map((products) => ({ params: { ...p, products }, priority: task.priority })));
          await markDone(db, task.id, "split", 0);
          log(`↔ ${label}: split`);
          continue;
        }
        const giveUp = (err instanceof WitsError && !err.retryable) || task.attempts >= MAX_ATTEMPTS;
        if (giveUp) failed++;
        errors.push(`${label}: ${msg}`);
        await markFailed(db, task.id, task.attempts, msg, giveUp);
        log(`✗ ${label}: ${msg}`);
      }
    }
    const status = errors.length === 0 ? "success" : errors.length < calls ? "partial" : "failed";
    return finish(status, errors.length ? errors.slice(0, 5).join("\n") : undefined);
  } catch (err) {
    return finish("failed", err instanceof Error ? err.message : String(err));
  }
}
