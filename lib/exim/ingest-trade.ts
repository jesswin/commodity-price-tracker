import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/lib/db-client";
import { countries, hsCodes, tradeFlows } from "@/db/schema";
import { ComtradeError, fetchComtrade, LIMITS, modeFromEnv, parseRecords, type ComtradeMode, type ComtradeQuery, type ParsedFlow } from "./comtrade";
import { HS_SEED } from "./hs-seed";
import { callsToday, chunk, claim, enqueue, markDone, markFailed, pendingCount, refresh, startRun } from "./queue";
import { comtradeCodeMap, WORLD_ISO3 } from "./seed";

export { taskKey } from "./queue";

/**
 * Comtrade ingestion as a resumable queue.
 *
 * 1. plan(): turns "what we want" into API calls (rows in trade_fetch_queue). Re-planning is a
 *    no-op for calls already queued, because each call is keyed by a hash of its parameters.
 * 2. run(): works through pending calls in priority order, inside a daily call budget and a time
 *    budget, spacing calls out. A call that hits the row cap is split into smaller calls.
 *    Every write is an upsert on the natural key, so re-running never duplicates data.
 * Every run is logged in ingestion_runs.
 */

export const SOURCE = "comtrade";
export const INDIA_CODE = 699; // Comtrade's code for India since 1975 (356 is the pre-1975 code)
export const WORLD_CODE = 0;
const DAILY_CALL_LIMIT = 480; // free tier allows 500/day; keep headroom for manual checks
const SPLIT_TOP_REPORTERS = 40;
const MAX_ATTEMPTS = 5;

export type TaskKind = "imports_world" | "india_exports" | "bilateral" | "india_monthly";
export type TaskParams = ComtradeQuery & { kind: TaskKind };

/** Years we keep: the last complete year and the five before it. */
export function tradeYears(now = new Date()) {
  const latest = now.getUTCFullYear() - 1;
  return { latest, years: Array.from({ length: 6 }, (_, i) => String(latest - 5 + i)) };
}

/** The last 24 months, as "YYYYMM". */
export function recentMonths(now = new Date(), count = 24): string[] {
  const out: string[] = [];
  for (let i = count; i >= 1; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push(`${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

/** How many HS codes / periods per call, per mode, so a typical call stays under the row cap. */
const CHUNKS: Record<ComtradeMode, Record<"imports_world" | "india_exports" | "bilateral" | "india_monthly", { hs4: number; hs6: number }>> = {
  keyed: {
    imports_world: { hs4: 10, hs6: 20 }, // ~200 reporters × codes × 6 years
    india_exports: { hs4: 25, hs6: 50 }, // ~200 partners × codes × 6 years
    bilateral: { hs4: 5, hs6: 0 }, // all × all is big: 4-digit only (6-digit share uses India's own figures)
    india_monthly: { hs4: 50, hs6: 0 },
  },
  preview: {
    imports_world: { hs4: 2, hs6: 2 },
    india_exports: { hs4: 2, hs6: 2 },
    bilateral: { hs4: 1, hs6: 0 },
    india_monthly: { hs4: 25, hs6: 0 },
  },
};

export function planTasks(mode: ComtradeMode, hs4: string[], hs6: string[], now = new Date()): { params: TaskParams; priority: number }[] {
  const { latest, years } = tradeYears(now);
  const periodChunks = chunk(years, LIMITS[mode].maxPeriods);
  const tasks: { params: TaskParams; priority: number }[] = [];
  const add = (params: TaskParams, priority: number) => tasks.push({ params, priority });

  for (const [codes, level] of [[hs4, 4], [hs6, 6]] as const) {
    const boost = level === 6 ? 100 : 0; // 4-digit first: it powers the main pages
    const c = CHUNKS[mode];
    if (c.imports_world[`hs${level}`])
      for (const hs of chunk(codes, c.imports_world[`hs${level}`]))
        for (const periods of periodChunks)
          add({ kind: "imports_world", freq: "A", flow: "M", partners: [WORLD_CODE], hs, periods }, 10 + boost);
    if (c.india_exports[`hs${level}`])
      for (const hs of chunk(codes, c.india_exports[`hs${level}`]))
        for (const periods of periodChunks)
          add({ kind: "india_exports", freq: "A", flow: "X", reporters: [INDIA_CODE], hs, periods }, 20 + boost);
    if (c.bilateral[`hs${level}`])
      for (const [year, prio] of [[latest, 30], [latest - 1, 40], [latest - 5, 50]] as const)
        for (const hs of chunk(codes, c.bilateral[`hs${level}`]))
          add({ kind: "bilateral", freq: "A", flow: "M", hs, periods: [String(year)] }, prio + boost);
    if (c.india_monthly[`hs${level}`])
      for (const hs of chunk(codes, c.india_monthly[`hs${level}`]))
        for (const periods of chunk(recentMonths(now), LIMITS[mode].maxPeriods))
          add({ kind: "india_monthly", freq: "M", flow: "X", reporters: [INDIA_CODE], partners: [WORLD_CODE], hs, periods }, 35 + boost);
  }
  return tasks;
}

/**
 * Splits a call that hit the row cap: first by period, then by HS code, then (for "all reporters")
 * into one call per major importer, then by halving the reporter list.
 */
export function splitTask(p: TaskParams, topReporters: number[]): TaskParams[] | null {
  if (p.periods.length > 1) return p.periods.map((period) => ({ ...p, periods: [period] }));
  if (p.hs.length > 1) { const h = Math.ceil(p.hs.length / 2); return [{ ...p, hs: p.hs.slice(0, h) }, { ...p, hs: p.hs.slice(h) }]; }
  if (!p.reporters?.length) return topReporters.length ? topReporters.map((r) => ({ ...p, reporters: [r] })) : null;
  if (p.reporters.length > 1) { const h = Math.ceil(p.reporters.length / 2); return [{ ...p, reporters: p.reporters.slice(0, h) }, { ...p, reporters: p.reporters.slice(h) }]; }
  return null;
}

/** Queues every call we want; refreshes finished calls when their data may have changed. */
export async function plan(db: Db, mode: ComtradeMode, now = new Date()) {
  const hs4 = HS_SEED.map((s) => s.code);
  const hs6 = (await db.select({ code: hsCodes.code }).from(hsCodes).where(and(eq(hsCodes.tracked, true), eq(hsCodes.level, 6))).orderBy(hsCodes.code)).map((r) => r.code);
  const added = await enqueue(db, SOURCE, planTasks(mode, hs4, hs6, now));

  // Countries keep revising and late reporters fill in recent years, so re-fetch: the latest year and
  // the monthly series after 7 days, everything else after 30. Failed calls get another go after 7 days.
  const { latest } = tradeYears(now);
  const recent = [String(latest), String(latest + 1), ...recentMonths(now, 6)];
  await refresh(db, SOURCE, 30,
    sql`status = 'done' and updated_at < now() - interval '7 days' and params->'periods' ?| ${sql.raw(`array[${recent.map((p) => `'${p}'`).join(",")}]`)}`);
  return { added, hs4: hs4.length, hs6: hs6.length };
}

/** Biggest importers of these codes in this period (from World totals we already have), for splitting. */
async function topImporters(db: Db, p: TaskParams): Promise<number[]> {
  const rows = await db.select({ code: countries.comtradeCode }).from(tradeFlows)
    .innerJoin(countries, eq(countries.iso3, tradeFlows.reporterIso3))
    .where(and(inArray(tradeFlows.hsCode, p.hs), eq(tradeFlows.flow, "import"), eq(tradeFlows.freq, "A"),
      inArray(tradeFlows.period, p.periods), eq(tradeFlows.partnerIso3, WORLD_ISO3), eq(countries.isGroup, false)))
    .groupBy(countries.comtradeCode).orderBy(desc(sql`sum(${tradeFlows.valueUsd})`)).limit(SPLIT_TOP_REPORTERS);
  return rows.map((r) => r.code);
}

/** Maps Comtrade codes to ISO3 and drops duplicates (two codes for one country: keep the canonical one). */
export function toFlowRows(rows: ParsedFlow[], codeToIso3: Map<number, string>, canonical: Set<number>) {
  const out = new Map<string, { row: typeof tradeFlows.$inferInsert; canonical: boolean }>();
  let unmapped = 0;
  for (const r of rows) {
    const reporterIso3 = codeToIso3.get(r.reporterCode), partnerIso3 = codeToIso3.get(r.partnerCode);
    if (!reporterIso3 || !partnerIso3) { unmapped++; continue; }
    const row = {
      reporterIso3, partnerIso3, hsCode: r.hsCode, flow: r.flow, freq: r.freq, period: r.period, valueUsd: r.valueUsd,
      qty: r.qty, qtyUnit: r.qtyUnit, netWeightKg: r.netWeightKg, source: SOURCE,
    };
    const key = [reporterIso3, partnerIso3, r.hsCode, r.flow, r.freq, r.period].join("|");
    const isCanon = canonical.has(r.reporterCode) && canonical.has(r.partnerCode);
    const prev = out.get(key);
    if (!prev || (isCanon && !prev.canonical)) out.set(key, { row, canonical: isCanon });
  }
  return { rows: [...out.values()].map((v) => v.row), unmapped };
}

async function upsertFlows(db: Db, rows: (typeof tradeFlows.$inferInsert)[]) {
  for (const part of chunk(rows, 1000)) {
    await db.insert(tradeFlows).values(part).onConflictDoUpdate({
      target: [tradeFlows.reporterIso3, tradeFlows.partnerIso3, tradeFlows.hsCode, tradeFlows.flow, tradeFlows.freq, tradeFlows.period, tradeFlows.source],
      set: { valueUsd: sql`excluded.value_usd`, qty: sql`excluded.qty`, qtyUnit: sql`excluded.qty_unit`, netWeightKg: sql`excluded.net_weight_kg`, fetchedAt: sql`now()` },
    });
  }
  return rows.length;
}

export type TradeIngestOptions = {
  /** Stop starting new calls after this long. */
  budgetMs?: number;
  /** Cap on calls for this run (still within the daily limit). */
  maxCalls?: number;
  /** Only HS codes starting with these 4-digit codes. */
  only?: string[];
  mode?: ComtradeMode;
  log?: (msg: string) => void;
};

export type TradeIngestSummary = {
  ok: boolean; status: "success" | "partial" | "failed" | "skipped"; runId: number; mode: ComtradeMode;
  planned: number; calls: number; rowsUpserted: number; split: number; failed: number; pending: number; durationMs: number; error?: string;
};

export async function runTradeIngest(db: Db, opts: TradeIngestOptions = {}): Promise<TradeIngestSummary> {
  const started = Date.now();
  const mode = opts.mode ?? modeFromEnv();
  const log = opts.log ?? (() => {});
  const run = await startRun(db, SOURCE);
  let calls = 0, rowsUpserted = 0, split = 0, failed = 0, planned = 0;
  const errors: string[] = [];

  const finish = async (status: TradeIngestSummary["status"], error?: string) => {
    await run.finish(status, { rowsUpserted, calls, error });
    const pending = await pendingCount(db, SOURCE);
    return { ok: status !== "failed", status, runId: run.id, mode, planned, calls, rowsUpserted, split, failed, pending, durationMs: Date.now() - started, error };
  };

  try {
    planned = (await plan(db, mode)).added;
    const [codeToIso3, canonicalRows] = await Promise.all([comtradeCodeMap(), db.select({ c: countries.comtradeCode }).from(countries)]);
    if (canonicalRows.length === 0) return finish("failed", "countries table is empty: run `npm run seed:exim` first");
    const canonical = new Set(canonicalRows.map((r) => r.c));

    const budgetLeft = DAILY_CALL_LIMIT - (await callsToday(db, SOURCE));
    const maxCalls = Math.min(budgetLeft, opts.maxCalls ?? Infinity);
    if (maxCalls <= 0) return finish("skipped", "daily Comtrade call budget used up");

    let lastCall = 0;
    while (calls < maxCalls && Date.now() - started < (opts.budgetMs ?? Infinity)) {
      const onlyFilter = opts.only?.length
        ? sql`and exists (select 1 from jsonb_array_elements_text(params->'hs') h where left(h, 4) in (${sql.join(opts.only.map((o) => sql`${o}`), sql`, `)}))`
        : undefined;
      const task = await claim<TaskParams>(db, SOURCE, onlyFilter);
      if (!task) break;
      const wait = lastCall + LIMITS[mode].spacingMs - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      lastCall = Date.now();
      calls++;
      const p = task.params;
      const label = `${p.kind} ${p.flow} hs=${p.hs.join(",")} periods=${p.periods.join(",")}${p.reporters ? ` rep=${p.reporters.length}` : ""}`;
      try {
        const { records, truncated } = await fetchComtrade(p, mode);
        const parsed = parseRecords(records);
        const mapped = toFlowRows(parsed.rows, codeToIso3, canonical);
        rowsUpserted += await upsertFlows(db, mapped.rows);
        let status = "done";
        if (truncated) {
          const children = splitTask(p, await topImporters(db, p));
          if (children) {
            await enqueue(db, SOURCE, children.map((c) => ({ params: c, priority: task.priority })));
            status = "split";
            split++;
          }
        }
        await markDone(db, task.id, status as "done" | "split", records.length, truncated && status === "done" ? "row cap reached; partial" : null);
        log(`✓ ${label}: ${records.length} records, ${mapped.rows.length} rows${truncated ? ` (cap → ${status})` : ""}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const giveUp = (err instanceof ComtradeError && !err.retryable) || task.attempts >= MAX_ATTEMPTS;
        if (giveUp) failed++;
        errors.push(`${label}: ${msg}`);
        await markFailed(db, task.id, task.attempts, msg, giveUp);
        log(`✗ ${label}: ${msg}`);
        if (err instanceof ComtradeError && (err.status === 401 || err.status === 403)) break; // bad key: stop
      }
    }
    const status = errors.length === 0 ? "success" : errors.length < calls ? "partial" : "failed";
    return finish(status, errors.length ? errors.slice(0, 5).join("\n") : undefined);
  } catch (err) {
    return finish("failed", err instanceof Error ? err.message : String(err));
  }
}
