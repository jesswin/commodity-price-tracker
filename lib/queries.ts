import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { sql, type SQL } from "drizzle-orm";
import { getDb } from "./db";
import { SORTABLE, type FilterOptions, type Option, type PriceFilters, type PriceQuery, type PriceRow, type SortKey,
  type MarketRef, type Summary, type PricePoint, type Group, type CommodityGroup, type MarketGroup, type HistoryPoint, type StateIndexRow, type CommodityIndexRow, type MarketIndexRow,
  type WatchKey, type WatchPrice, type SearchIndex,
} from "./queries-types";

export * from "./queries-types";

/**
 * All server-side data access lives here. Pages read from our DB only, never from data.gov.in.
 * Every query is cached ('use cache') on the "mandi" profile (3h revalidate) and tagged "prices",
 * which the ingest cron invalidates after a successful run.
 */

function tagged() {
  cacheLife("mandi");
  cacheTag("prices");
}

async function rows<T>(query: SQL): Promise<T[]> {
  return (await getDb().execute(query)) as unknown as T[];
}

// ---------------------------------------------------------------------------------------------
// Dates & KPIs

export async function getLatestDate(): Promise<string | null> {
  "use cache";
  tagged();
  const [r] = await rows<{ d: string | null }>(sql`select max(arrival_date)::text as d from prices`);
  return r?.d ?? null;
}

export async function getAvailableDates(limit = 90): Promise<string[]> {
  "use cache";
  tagged();
  const r = await rows<{ d: string }>(
    sql`select distinct arrival_date::text as d from prices order by d desc limit ${limit}`,
  );
  return r.map((x) => x.d);
}

export type Kpis = {
  date: string | null;
  markets: number;
  commodities: number;
  states: number;
  rows: number;
  lastUpdated: string | null;
  lastRunStatus: string | null;
};

export async function getKpis(): Promise<Kpis> {
  "use cache";
  tagged();
  const date = await getLatestDate();
  const [counts] = date
    ? await rows<{ markets: number; commodities: number; states: number; rows: number }>(sql`
        select count(distinct p.market_id)::int as markets,
               count(distinct p.commodity_id)::int as commodities,
               count(distinct d.state_id)::int as states,
               count(*)::int as rows
        from prices p
        join markets m on m.id = p.market_id
        join districts d on d.id = m.district_id
        where p.arrival_date = ${date}`)
    : [{ markets: 0, commodities: 0, states: 0, rows: 0 }];
  const [run] = await rows<{ last_ok: string | null; last_status: string | null }>(sql`
    select (select max(finished_at)::text from ingest_runs where status in ('success', 'partial')) as last_ok,
           (select status from ingest_runs order by id desc limit 1) as last_status`);
  return { date, ...counts, lastUpdated: run?.last_ok ?? null, lastRunStatus: run?.last_status ?? null };
}

// ---------------------------------------------------------------------------------------------
// Filter options (small enough to ship whole to the client for cascading selects)

export async function getFilterOptions(): Promise<FilterOptions> {
  "use cache";
  tagged();
  const [states, districts, markets, commodities] = await Promise.all([
    rows<Option>(sql`select slug, name from states order by name`),
    rows<Option & { state: string }>(sql`
      select d.slug, d.name, s.slug as state from districts d join states s on s.id = d.state_id order by d.name`),
    rows<Option & { state: string; district: string }>(sql`
      select m.slug, m.name, s.slug as state, d.slug as district
      from markets m join districts d on d.id = m.district_id join states s on s.id = d.state_id
      order by m.name`),
    rows<Option & { category: string }>(sql`select slug, name, category from commodities order by name`),
  ]);
  return { states, districts, markets, commodities };
}

// ---------------------------------------------------------------------------------------------
// Price table

const SORT_SQL: Record<SortKey, SQL> = {
  state: sql`state`,
  district: sql`district`,
  market: sql`market`,
  commodity: sql`commodity`,
  variety: sql`variety`,
  min: sql`min`,
  modal: sql`modal`,
  max: sql`max`,
  change: sql`change_pct`,
  date: sql`date`,
};

/** WHERE clauses for a filter scope on one arrival date. Expects aliases p, m, d, s, c. */
function scopeWhere(f: PriceFilters, date: string): SQL[] {
  const where: SQL[] = [sql`p.arrival_date = ${date}`];
  if (f.state) where.push(sql`s.slug = ${f.state}`);
  if (f.district) where.push(sql`d.slug = ${f.district}`);
  if (f.market) where.push(sql`m.slug = ${f.market}`);
  if (f.commodity) where.push(sql`c.slug = ${f.commodity}`);
  if (f.category) where.push(sql`c.category = ${f.category}`);
  if (f.q?.trim()) {
    const like = `%${f.q.trim().replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
    where.push(sql`(m.name ilike ${like} or d.name ilike ${like} or c.name ilike ${like} or p.variety ilike ${like} or s.name ilike ${like})`);
  }
  return where;
}

const FROM_JOINED = sql`
  from prices p
  join markets m on m.id = p.market_id
  join districts d on d.id = m.district_id
  join states s on s.id = d.state_id
  join commodities c on c.id = p.commodity_id`;

/** Previous-price lookback window: a series counts as "changed vs previous day" only within this many days. */
const PREV_WINDOW_DAYS = 7;

export async function getPrices(query: PriceQuery): Promise<{ rows: PriceRow[]; total: number; date: string | null }> {
  "use cache";
  tagged();
  const date = query.date ?? (await getLatestDate());
  if (!date) return { rows: [], total: 0, date: null };

  const where = scopeWhere(query, date);

  const sortKey: SortKey = query.sort && SORTABLE.includes(query.sort) ? query.sort : "commodity";
  const dir = query.dir === "desc" ? sql`desc` : sql`asc`;
  const pageSize = Math.min(Math.max(query.pageSize ?? 50, 1), 200);
  const page = Math.max(query.page ?? 1, 1);

  const result = await rows<PriceRow & { total: number }>(sql`
    with base as (
      select p.id, p.market_id, p.commodity_id, p.variety, p.grade, p.arrival_date,
             s.name as state, s.slug as "stateSlug", d.name as district, d.slug as "districtSlug",
             m.name as market, m.slug as "marketSlug", c.name as commodity, c.slug as "commoditySlug", c.category,
             p.min_price as min, p.max_price as max, p.modal_price as modal
      from prices p
      join markets m on m.id = p.market_id
      join districts d on d.id = m.district_id
      join states s on s.id = d.state_id
      join commodities c on c.id = p.commodity_id
      where ${sql.join(where, sql` and `)}
    ), joined as (
      select b.*, b.arrival_date::text as date, prev.modal_price as "prevModal", prev.arrival_date::text as "prevDate",
             case when prev.modal_price > 0 then (b.modal - prev.modal_price) / prev.modal_price * 100 end as change_pct
      from base b
      left join lateral (
        select pp.modal_price, pp.arrival_date from prices pp
        where pp.market_id = b.market_id and pp.commodity_id = b.commodity_id
          and pp.variety = b.variety and pp.grade = b.grade
          and pp.arrival_date < b.arrival_date
          and pp.arrival_date >= b.arrival_date - ${PREV_WINDOW_DAYS}::int
        order by pp.arrival_date desc
        limit 1
      ) prev on true
    )
    select id, state, "stateSlug", district, "districtSlug", market, "marketSlug", commodity, "commoditySlug",
           category, variety, grade, date, min, max, modal, "prevModal", "prevDate",
           change_pct as "changePct", count(*) over ()::int as total
    from joined
    ${query.withChangeOnly ? sql`where change_pct is not null` : sql``}
    order by ${SORT_SQL[sortKey]} ${dir} nulls last, commodity, market, id
    limit ${pageSize} offset ${(page - 1) * pageSize}`);

  const total = result[0]?.total ?? 0;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  return { rows: result.map(({ total: _t, ...r }) => r), total, date };
}

export async function getMovers(filters: PriceFilters, limit = 5) {
  "use cache";
  tagged();
  const base = { ...filters, q: undefined, withChangeOnly: true, sort: "change" as const, pageSize: limit };
  const [gainers, losers] = await Promise.all([
    getPrices({ ...base, dir: "desc" }),
    getPrices({ ...base, dir: "asc" }),
  ]);
  return {
    date: gainers.date,
    gainers: gainers.rows.filter((r) => (r.changePct ?? 0) > 0),
    losers: losers.rows.filter((r) => (r.changePct ?? 0) < 0),
  };
}

// ---------------------------------------------------------------------------------------------
// Entity lookups (by slug)

export async function getStateBySlug(slug: string): Promise<Option | null> {
  "use cache";
  tagged();
  const [r] = await rows<Option>(sql`select slug, name from states where slug = ${slug}`);
  return r ?? null;
}

export async function getCommodityBySlug(slug: string): Promise<(Option & { category: string }) | null> {
  "use cache";
  tagged();
  const [r] = await rows<Option & { category: string }>(sql`select slug, name, category from commodities where slug = ${slug}`);
  return r ?? null;
}

export async function getMarketBySlugs(state: string, district: string, market: string): Promise<MarketRef | null> {
  "use cache";
  tagged();
  const [r] = await rows<{ ss: string; sn: string; ds: string; dn: string; ms: string; mn: string }>(sql`
    select s.slug as ss, s.name as sn, d.slug as ds, d.name as dn, m.slug as ms, m.name as mn
    from markets m join districts d on d.id = m.district_id join states s on s.id = d.state_id
    where s.slug = ${state} and d.slug = ${district} and m.slug = ${market}`);
  return r
    ? { state: { slug: r.ss, name: r.sn }, district: { slug: r.ds, name: r.dn }, market: { slug: r.ms, name: r.mn } }
    : null;
}

// ---------------------------------------------------------------------------------------------
// Summaries and groupings (latest day unless a date is given)

export async function getSummary(filters: PriceFilters): Promise<Summary> {
  "use cache";
  tagged();
  const date = filters.date ?? (await getLatestDate());
  const empty: Summary = { date, rows: 0, markets: 0, commodities: 0, minPrice: null, maxPrice: null, avgModal: null, highest: null, lowest: null };
  if (!date) return empty;
  const where = sql.join(scopeWhere(filters, date), sql` and `);
  const [agg] = await rows<Omit<Summary, "date" | "highest" | "lowest">>(sql`
    select count(*)::int as rows, count(distinct p.market_id)::int as markets, count(distinct p.commodity_id)::int as commodities,
           min(p.min_price) as "minPrice", max(p.max_price) as "maxPrice", avg(p.modal_price) as "avgModal"
    ${FROM_JOINED} where ${where}`);
  if (!agg?.rows) return empty;
  const point = (dir: SQL) => rows<PricePoint>(sql`
    select p.modal_price as price, m.name as market, d.name as district, s.name as state, c.name as commodity
    ${FROM_JOINED} where ${where} order by p.modal_price ${dir}, m.name limit 1`);
  const [[highest], [lowest]] = await Promise.all([point(sql`desc`), point(sql`asc`)]);
  return { date, ...agg, highest: highest ?? null, lowest: lowest ?? null };
}


async function groupBy(by: "commodity" | "market" | "state", filters: PriceFilters): Promise<(Group & Record<string, unknown>)[]> {
  const date = filters.date ?? (await getLatestDate());
  if (!date) return [];
  const where = sql.join(scopeWhere(filters, date), sql` and `);
  const cols = {
    commodity: sql`c.slug, c.name, c.category`,
    market: sql`m.slug, m.name, d.slug as "districtSlug", d.name as district, s.slug as "stateSlug", s.name as state`,
    state: sql`s.slug, s.name`,
  }[by];
  const group = { commodity: sql`c.slug, c.name, c.category`, market: sql`m.slug, m.name, d.slug, d.name, s.slug, s.name`, state: sql`s.slug, s.name` }[by];
  return rows(sql`
    select ${cols}, count(distinct p.market_id)::int as markets, count(*)::int as rows,
           avg(p.modal_price) as "avgModal", min(p.min_price) as "minPrice", max(p.max_price) as "maxPrice"
    ${FROM_JOINED} where ${where}
    group by ${group}
    order by ${by === "state" ? sql`"avgModal" desc` : sql`name`}`);
}


export async function getCommodityGroups(filters: PriceFilters): Promise<CommodityGroup[]> {
  "use cache";
  tagged();
  return (await groupBy("commodity", filters)) as CommodityGroup[];
}

export async function getMarketGroups(filters: PriceFilters): Promise<MarketGroup[]> {
  "use cache";
  tagged();
  return (await groupBy("market", filters)) as MarketGroup[];
}

export async function getStateGroups(filters: PriceFilters): Promise<Group[]> {
  "use cache";
  tagged();
  return groupBy("state", filters);
}

// ---------------------------------------------------------------------------------------------
// History (our own daily snapshots)


/**
 * Daily series for one commodity, optionally narrowed to a state / district / market.
 * Several varieties on one day are combined: lowest min, highest max, average modal.
 */
export async function getHistory(
  scope: { commodity: string; state?: string; district?: string; market?: string },
  days = 365,
): Promise<HistoryPoint[]> {
  "use cache";
  tagged();
  const latest = await getLatestDate();
  if (!latest) return [];
  const where: SQL[] = [sql`c.slug = ${scope.commodity}`, sql`p.arrival_date > ${latest}::date - ${days}::int`];
  if (scope.state) where.push(sql`s.slug = ${scope.state}`);
  if (scope.district) where.push(sql`d.slug = ${scope.district}`);
  if (scope.market) where.push(sql`m.slug = ${scope.market}`);
  return rows<HistoryPoint>(sql`
    select p.arrival_date::text as date, min(p.min_price) as min, max(p.max_price) as max,
           avg(p.modal_price) as modal, count(*)::int as varieties
    ${FROM_JOINED} where ${sql.join(where, sql` and `)}
    group by p.arrival_date order by p.arrival_date`);
}

// ---------------------------------------------------------------------------------------------
// Index pages and sitemap


export async function getStatesIndex(): Promise<StateIndexRow[]> {
  "use cache";
  tagged();
  const date = await getLatestDate();
  return rows<StateIndexRow>(sql`
    select s.slug, s.name,
           count(distinct p.market_id)::int as markets, count(distinct p.commodity_id)::int as commodities, count(p.id)::int as rows
    from states s
    left join districts d on d.state_id = s.id
    left join markets m on m.district_id = d.id
    left join prices p on p.market_id = m.id and p.arrival_date = ${date ?? "1900-01-01"}
    group by s.slug, s.name order by s.name`);
}


/** Each state's most widely traded crops today (by number of markets), for the picture strip on state cards. */
export async function getStateTopCrops(limit = 4): Promise<Record<string, { slug: string; category: string }[]>> {
  "use cache";
  tagged();
  const date = await getLatestDate();
  if (!date) return {};
  const all = await rows<{ state: string; slug: string; category: string }>(sql`
    select s.slug as state, c.slug, c.category
    ${FROM_JOINED} where p.arrival_date = ${date}
    group by s.slug, c.slug, c.category
    order by s.slug, count(distinct p.market_id) desc, c.slug`);
  const out: Record<string, { slug: string; category: string }[]> = {};
  for (const r of all) {
    const list = (out[r.state] ??= []);
    if (list.length < limit) list.push({ slug: r.slug, category: r.category });
  }
  return out;
}

export async function getCommoditiesIndex(): Promise<CommodityIndexRow[]> {
  "use cache";
  tagged();
  const date = await getLatestDate();
  return rows<CommodityIndexRow>(sql`
    select c.slug, c.name, c.category,
           count(distinct p.market_id)::int as markets, count(distinct d.state_id)::int as states
    from commodities c
    left join prices p on p.commodity_id = c.id and p.arrival_date = ${date ?? "1900-01-01"}
    left join markets m on m.id = p.market_id
    left join districts d on d.id = m.district_id
    group by c.slug, c.name, c.category order by c.name`);
}


export async function getMarketsIndex(): Promise<MarketIndexRow[]> {
  "use cache";
  tagged();
  const date = await getLatestDate();
  const day = date ?? "1900-01-01";
  return rows<MarketIndexRow>(sql`
    with today as (select distinct market_id, commodity_id from prices where arrival_date = ${day}),
    pop as (select commodity_id, count(*) as n from today group by commodity_id),
    ranked as (
      -- What sets this market apart: its least widespread crops first (ignoring one-off oddities),
      -- so the cards don't all show the same tomato and onion.
      select t.market_id, c.slug, c.category,
        row_number() over (partition by t.market_id order by (p.n < 15), p.n, c.slug) as r
      from today t join commodities c on c.id = t.commodity_id join pop p on p.commodity_id = t.commodity_id),
    top as (
      select market_id, count(*)::int as commodities,
        coalesce(json_agg(json_build_object('slug', slug, 'category', category) order by r) filter (where r <= 4), '[]') as top
      from ranked group by market_id)
    select m.slug, m.name, d.name as district, d.slug as "districtSlug", s.name as state, s.slug as "stateSlug",
           coalesce(top.commodities, 0) as commodities, coalesce(top.top, '[]') as top
    from markets m
    join districts d on d.id = m.district_id
    join states s on s.id = d.state_id
    left join top on top.market_id = m.id
    order by s.name, d.name, m.name`);
}

/** URL paths with prices in the last `days` days, for the sitemap. */
export async function getSitemapPaths(days = 30) {
  "use cache";
  tagged();
  const latest = await getLatestDate();
  if (!latest) return { states: [], stateCommodities: [], markets: [], marketCommodities: [], commodities: [] };
  const recent = sql`p.arrival_date > ${latest}::date - ${days}::int`;
  const [states, stateCommodities, markets, marketCommodities, commodities] = await Promise.all([
    rows<{ path: string }>(sql`select distinct '/prices/' || s.slug as path ${FROM_JOINED} where ${recent}`),
    rows<{ path: string }>(sql`select distinct '/prices/' || s.slug || '/' || c.slug as path ${FROM_JOINED} where ${recent}`),
    rows<{ path: string }>(sql`select distinct '/market/' || s.slug || '/' || d.slug || '/' || m.slug as path ${FROM_JOINED} where ${recent}`),
    rows<{ path: string }>(sql`select distinct '/market/' || s.slug || '/' || d.slug || '/' || m.slug || '/' || c.slug as path ${FROM_JOINED} where ${recent}`),
    rows<{ path: string }>(sql`select distinct '/commodity/' || c.slug as path ${FROM_JOINED} where ${recent}`),
  ]);
  const p = (r: { path: string }[]) => r.map((x) => x.path);
  return {
    latest,
    states: p(states), stateCommodities: p(stateCommodities), markets: p(markets),
    marketCommodities: p(marketCommodities), commodities: p(commodities),
  };
}

// ---------------------------------------------------------------------------------------------
// Watchlist, export, search


/** Latest day's price for each (market, commodity) pair; varieties are combined like the history series. */
export async function getWatchlistPrices(items: WatchKey[]): Promise<WatchPrice[]> {
  "use cache";
  tagged();
  if (!items.length) return [];
  const keys = sql.join(items.map((i) => sql`(${i.state}, ${i.district}, ${i.market}, ${i.commodity})`), sql`, `);
  return rows<WatchPrice>(sql`
    with k(state, district, market, commodity) as (values ${keys}),
    series as (
      select s.slug as state, d.slug as district, m.slug as market, c.slug as commodity,
             s.name as "stateName", d.name as "districtName", m.name as "marketName", c.name as "commodityName",
             p.arrival_date, min(p.min_price) as min, max(p.max_price) as max, avg(p.modal_price) as modal, count(*)::int as varieties,
             row_number() over (partition by s.slug, d.slug, m.slug, c.slug order by p.arrival_date desc) as rn
      ${FROM_JOINED}
      join k on k.state = s.slug and k.district = d.slug and k.market = m.slug and k.commodity = c.slug
      group by s.slug, d.slug, m.slug, c.slug, s.name, d.name, m.name, c.name, p.arrival_date
    )
    select cur.state, cur.district, cur.market, cur.commodity, cur."stateName", cur."districtName", cur."marketName", cur."commodityName",
           cur.arrival_date::text as date, cur.min, cur.max, cur.modal, cur.varieties,
           case when prev.modal > 0 and prev.arrival_date >= cur.arrival_date - ${PREV_WINDOW_DAYS}::int
                then (cur.modal - prev.modal) / prev.modal * 100 end as "changePct"
    from series cur
    left join series prev on prev.state = cur.state and prev.district = cur.district and prev.market = cur.market
                          and prev.commodity = cur.commodity and prev.rn = 2
    where cur.rn = 1`);
}

/** All rows for a filter scope (for CSV export). Not cached: exports are rare and can be large. */
export async function getPricesForExport(query: PriceQuery, limit = 20_000): Promise<PriceRow[]> {
  const pageSize = 200;
  const out: PriceRow[] = [];
  for (let page = 1; out.length < limit; page++) {
    const { rows: chunk, total } = await getPrices({ ...query, page, pageSize });
    out.push(...chunk);
    if (!chunk.length || out.length >= total) break;
  }
  return out.slice(0, limit);
}


export async function getSearchIndex(): Promise<SearchIndex> {
  "use cache";
  tagged();
  const o = await getFilterOptions();
  const stateName = new Map(o.states.map((s) => [s.slug, s.name]));
  const districtName = new Map(o.districts.map((d) => [`${d.state}/${d.slug}`, d.name]));
  return {
    states: o.states,
    commodities: o.commodities,
    markets: o.markets.map((m) => ({
      slug: m.slug,
      name: m.name,
      href: `/market/${m.state}/${m.district}/${m.slug}`,
      sub: `${districtName.get(`${m.state}/${m.district}`) ?? ""}, ${stateName.get(m.state) ?? ""}`,
    })),
  };
}
