import { eq, sql } from "drizzle-orm";
import type { Db } from "./db-client";
import { commodities, districts, ingestRuns, markets, prices, states } from "@/db/schema";
import { API_PAGE_SIZE, fetchRecordsPage, type ApiRecord } from "./api-client";
import { ACTIVE_RESOURCE_ID } from "./config";
import { categoryFor } from "./categories";
import { normalizeName, parseArrivalDate, slugify } from "./normalize";

type CleanRow = {
  state: string; stateSlug: string;
  district: string; districtSlug: string;
  market: string; marketSlug: string;
  commodity: string; commoditySlug: string;
  variety: string; grade: string; arrivalDate: string;
  min: number; max: number; modal: number;
};

type Counts = { fetched: number; inserted: number; updated: number; unchanged: number; skipped: number };

export type IngestSummary = Counts & {
  ok: boolean; status: "success" | "partial" | "failed"; runId: number; apiTotal?: number;
  pages: number; pagesDone: number; durationMs: number; error?: string;
};

export type IngestOptions = {
  /** Stop starting new pages after this many ms (keep under the platform's function limit). */
  budgetMs?: number;
  /** Pages fetched in parallel. data.gov.in rate-limits bursts, so keep this small. */
  concurrency?: number;
};

export function cleanRecord(r: ApiRecord): CleanRow | null {
  const arrivalDate = parseArrivalDate(r.arrival_date);
  const { min_price: min, max_price: max, modal_price: modal } = r;
  if (!arrivalDate) return null;
  if (![min, max, modal].every((n) => Number.isFinite(n) && n > 0)) return null;
  if (min > max || modal < min || modal > max) return null;
  const state = normalizeName(r.state), district = normalizeName(r.district);
  const market = normalizeName(r.market), commodity = normalizeName(r.commodity);
  const row = {
    state, stateSlug: slugify(state), district, districtSlug: slugify(district),
    market, marketSlug: slugify(market), commodity, commoditySlug: slugify(commodity),
    variety: normalizeName(r.variety), grade: normalizeName(r.grade), arrivalDate, min, max, modal,
  };
  if (!row.stateSlug || !row.districtSlug || !row.marketSlug || !row.commoditySlug) return null;
  return row;
}

const uniqBy = <T>(arr: T[], key: (t: T) => string) => [...new Map(arr.map((x) => [key(x), x])).values()];
const naturalKey = (r: CleanRow) =>
  [r.stateSlug, r.districtSlug, r.marketSlug, r.commoditySlug, r.variety, r.grade, r.arrivalDate].join("|");

/** Upserts one page (≤1000 rows) of dimensions and prices. Returns insert/update counts. */
async function writeRows(db: Db, rows: CleanRow[]) {
  const stateIds = new Map<string, number>();
  const s = await db.insert(states)
    .values(uniqBy(rows, (r) => r.stateSlug).map((r) => ({ name: r.state, slug: r.stateSlug })))
    .onConflictDoUpdate({ target: states.slug, set: { name: sql`excluded.name` } })
    .returning({ id: states.id, slug: states.slug });
  s.forEach((x) => stateIds.set(x.slug, x.id));

  const districtIds = new Map<string, number>();
  const d = await db.insert(districts)
    .values(uniqBy(rows, (r) => `${r.stateSlug}/${r.districtSlug}`)
      .map((r) => ({ stateId: stateIds.get(r.stateSlug)!, name: r.district, slug: r.districtSlug })))
    .onConflictDoUpdate({ target: [districts.stateId, districts.slug], set: { name: sql`excluded.name` } })
    .returning({ id: districts.id, stateId: districts.stateId, slug: districts.slug });
  d.forEach((x) => districtIds.set(`${x.stateId}/${x.slug}`, x.id));
  const districtIdFor = (r: CleanRow) => districtIds.get(`${stateIds.get(r.stateSlug)}/${r.districtSlug}`)!;

  const marketIds = new Map<string, number>();
  const m = await db.insert(markets)
    .values(uniqBy(rows, (r) => `${r.stateSlug}/${r.districtSlug}/${r.marketSlug}`)
      .map((r) => ({ districtId: districtIdFor(r), name: r.market, slug: r.marketSlug })))
    .onConflictDoUpdate({ target: [markets.districtId, markets.slug], set: { name: sql`excluded.name` } })
    .returning({ id: markets.id, districtId: markets.districtId, slug: markets.slug });
  m.forEach((x) => marketIds.set(`${x.districtId}/${x.slug}`, x.id));

  const commodityIds = new Map<string, number>();
  const c = await db.insert(commodities)
    .values(uniqBy(rows, (r) => r.commoditySlug)
      .map((r) => ({ name: r.commodity, slug: r.commoditySlug, category: categoryFor(r.commodity) })))
    .onConflictDoUpdate({ target: commodities.slug, set: { name: sql`excluded.name`, category: sql`excluded.category` } })
    .returning({ id: commodities.id, slug: commodities.slug });
  c.forEach((x) => commodityIds.set(x.slug, x.id));

  // Insert new rows; update existing ones only when a price changed. xmax = 0 marks a fresh insert.
  const now = new Date();
  const res = await db.insert(prices)
    .values(rows.map((r) => ({
      marketId: marketIds.get(`${districtIdFor(r)}/${r.marketSlug}`)!,
      commodityId: commodityIds.get(r.commoditySlug)!,
      variety: r.variety, grade: r.grade, arrivalDate: r.arrivalDate,
      minPrice: r.min, maxPrice: r.max, modalPrice: r.modal, fetchedAt: now,
    })))
    .onConflictDoUpdate({
      target: [prices.marketId, prices.commodityId, prices.variety, prices.grade, prices.arrivalDate],
      set: {
        minPrice: sql`excluded.min_price`, maxPrice: sql`excluded.max_price`,
        modalPrice: sql`excluded.modal_price`, fetchedAt: sql`excluded.fetched_at`,
      },
      setWhere: sql`(${prices.minPrice}, ${prices.maxPrice}, ${prices.modalPrice}) is distinct from (excluded.min_price, excluded.max_price, excluded.modal_price)`,
    })
    .returning({ isInsert: sql<boolean>`(xmax = 0)` });
  const inserted = res.filter((r) => r.isInsert).length;
  return { inserted, updated: res.length - inserted };
}

/**
 * Pulls today's snapshot page by page and upserts each page as it arrives, so a slow or failing
 * API still leaves whatever was fetched in the DB. Never deletes data: on failure the app keeps
 * serving the last stored prices.
 */
export async function runIngest(db: Db, opts: IngestOptions = {}): Promise<IngestSummary> {
  const { budgetMs = 240_000, concurrency = 3 } = opts;
  const t0 = Date.now();
  const [run] = await db.insert(ingestRuns)
    .values({ status: "running", resourceId: ACTIVE_RESOURCE_ID })
    .returning({ id: ingestRuns.id });

  const counts: Counts = { fetched: 0, inserted: 0, updated: 0, unchanged: 0, skipped: 0 };
  let apiTotal: number | undefined;
  let pages = 0, pagesDone = 0;
  const errors: string[] = [];

  // DB writes are serialized (they're fast); only the slow API calls run in parallel.
  let writeChain = Promise.resolve();
  const handlePage = async (offset: number) => {
    const page = await fetchRecordsPage(offset);
    apiTotal ??= page.total;
    const cleaned: CleanRow[] = [];
    let skipped = page.invalid;
    for (const r of page.records) {
      const c = cleanRecord(r);
      if (c) cleaned.push(c);
      else skipped++;
    }
    const rows = uniqBy(cleaned, naturalKey);
    skipped += cleaned.length - rows.length;
    const write = writeChain.then(async () => {
      const { inserted, updated } = rows.length ? await writeRows(db, rows) : { inserted: 0, updated: 0 };
      counts.fetched += page.records.length + page.invalid;
      counts.inserted += inserted;
      counts.updated += updated;
      counts.unchanged += rows.length - inserted - updated;
      counts.skipped += skipped;
      pagesDone++;
    });
    writeChain = write.catch(() => {});
    await write;
  };

  let status: IngestSummary["status"] = "success";
  try {
    await handlePage(0); // first page tells us the total
    pages = Math.ceil((apiTotal ?? 0) / API_PAGE_SIZE);
    const queue = Array.from({ length: Math.max(0, pages - 1) }, (_, i) => (i + 1) * API_PAGE_SIZE);
    // Shuffle so that if the budget cuts runs short on slow days, successive runs cover different pages.
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    const worker = async () => {
      for (let offset = queue.shift(); offset !== undefined; offset = queue.shift()) {
        if (Date.now() - t0 > budgetMs) {
          errors.push(`time budget reached; ${queue.length + 1} page(s) left for the next run`);
          queue.length = 0;
          return;
        }
        try {
          await handlePage(offset);
        } catch (err) {
          errors.push(`offset ${offset}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
    if (pagesDone < pages) status = "partial";
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
    status = pagesDone > 0 ? "partial" : "failed";
  }

  const error = errors.length ? errors.join("; ") : undefined;
  await db.update(ingestRuns)
    .set({ status, finishedAt: new Date(), apiTotal, ...counts, error })
    .where(eq(ingestRuns.id, run.id));

  const summary: IngestSummary = {
    ok: status !== "failed", status, runId: run.id, apiTotal, pages, pagesDone, ...counts,
    durationMs: Date.now() - t0, error,
  };
  (status === "failed" ? console.error : console.log)("[ingest]", JSON.stringify(summary));
  return summary;
}
