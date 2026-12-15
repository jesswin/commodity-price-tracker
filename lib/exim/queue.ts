import { createHash } from "node:crypto";
import { and, eq, gte, sql, type SQL } from "drizzle-orm";
import type { Db } from "@/lib/db-client";
import { ingestionRuns, tradeFetchQueue } from "@/db/schema";

/**
 * The API call queue shared by the EXIM jobs (Comtrade, WITS). A job plans the calls it wants,
 * then works through them within its budgets; whatever is left is picked up by the next run.
 */

/** Stable hash of a call's parameters (key order doesn't matter). */
export function taskKey(p: object): string {
  const canonical = JSON.stringify(Object.fromEntries(Object.entries(p).sort(([a], [b]) => a.localeCompare(b))));
  return createHash("sha1").update(canonical).digest("hex").slice(0, 24);
}

export const chunk = <T>(arr: T[], n: number) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));

/** Adds calls that aren't queued yet; returns how many were new. */
export async function enqueue<P extends object>(db: Db, source: string, tasks: { params: P; priority: number }[]) {
  let added = 0;
  for (const part of chunk(tasks, 500)) {
    const res = await db.insert(tradeFetchQueue)
      .values(part.map((t) => ({ source, taskKey: taskKey(t.params), params: t.params, priority: t.priority })))
      .onConflictDoNothing({ target: [tradeFetchQueue.source, tradeFetchQueue.taskKey] })
      .returning({ id: tradeFetchQueue.id });
    added += res.length;
  }
  return added;
}

/** Claims the next due call (a 15-minute lease, so two runs never take the same call). */
export async function claim<P>(db: Db, source: string, filter: SQL = sql``) {
  const rows = await db.execute<{ id: number; params: P; priority: number; attempts: number }>(sql`
    update trade_fetch_queue set next_attempt_at = now() + interval '15 minutes', attempts = attempts + 1, updated_at = now()
    where id = (
      select id from trade_fetch_queue
      where source = ${source} and status = 'pending' and next_attempt_at <= now() ${filter}
      order by priority, id limit 1 for update skip locked)
    returning id, params, priority, attempts`);
  return rows[0] ?? null;
}

export async function markDone(db: Db, id: number, status: "done" | "split", rows: number, note: string | null = null) {
  await db.update(tradeFetchQueue).set({ status, rows, lastError: note, updatedAt: new Date() }).where(eq(tradeFetchQueue.id, id));
}

/** Backs off 1h, 2h, 4h… or gives up. */
export async function markFailed(db: Db, id: number, attempts: number, message: string, giveUp: boolean) {
  await db.update(tradeFetchQueue).set({
    status: giveUp ? "failed" : "pending", lastError: message.slice(0, 500), updatedAt: new Date(),
    nextAttemptAt: new Date(Date.now() + 3_600_000 * 2 ** (attempts - 1)),
  }).where(eq(tradeFetchQueue.id, id));
}

/** API calls this source has made today (UTC), from the run log. */
export async function callsToday(db: Db, source: string) {
  const [r] = await db.select({ n: sql<number>`coalesce(sum(${ingestionRuns.calls}), 0)::int` }).from(ingestionRuns)
    .where(and(eq(ingestionRuns.source, source), gte(ingestionRuns.startedAt, sql`date_trunc('day', now() at time zone 'utc') at time zone 'utc'`)));
  return r?.n ?? 0;
}

export async function pendingCount(db: Db, source: string) {
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(tradeFetchQueue)
    .where(and(eq(tradeFetchQueue.source, source), eq(tradeFetchQueue.status, "pending")));
  return n;
}

/** Re-opens finished calls older than `days` (and failed ones after 7 days), so data stays fresh. */
export async function refresh(db: Db, source: string, days: number, extra: SQL = sql`false`) {
  await db.execute(sql`
    update trade_fetch_queue set status = 'pending', attempts = 0, next_attempt_at = now(), updated_at = now()
    where source = ${source} and (
      (status = 'done' and updated_at < now() - make_interval(days => ${days})) or
      (${extra}) or
      (status = 'failed' and updated_at < now() - interval '7 days'))`);
}

/** Starts a run log row; returns a function that closes it. */
export async function startRun(db: Db, source: string) {
  const [run] = await db.insert(ingestionRuns).values({ source, status: "running" }).returning({ id: ingestionRuns.id });
  return {
    id: run.id,
    finish: (status: string, f: { rowsUpserted: number; calls: number; error?: string }) =>
      db.update(ingestionRuns).set({ finishedAt: new Date(), status, rowsUpserted: f.rowsUpserted, calls: f.calls, error: f.error ?? null })
        .where(eq(ingestionRuns.id, run.id)),
  };
}
