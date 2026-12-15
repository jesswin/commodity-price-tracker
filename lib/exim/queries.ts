import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { sql, type SQL } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { cagr, latestCompleteYear, outlierKeys, rankOf, sharePct, unitValue } from "./metrics";

/**
 * Trade queries for the Export pages. Pages read only from our DB, never from Comtrade.
 * Cached on the "trade" profile and tagged "trade"; the trade cron invalidates the tag.
 *
 * Conventions:
 * - Importer side (what a country imports, from the World or from India) is as the importer reported
 *   it: values are CIF. India's own export figures are FOB. We never mix the two in one number.
 * - Group areas (World, "nes" regions, bunkers…) are never listed or ranked as markets.
 */

function tagged() {
  cacheLife("trade");
  cacheTag("trade");
}

async function rows<T>(query: SQL): Promise<T[]> {
  return (await getDb().execute(query)) as unknown as T[];
}

export const SOURCE_NAME = "UN Comtrade";

export type HsInfo = {
  code: string; level: number; parentCode: string | null; description: string; name: string | null;
  keywords: string[]; agmarknetCommodity: string | null;
};

export type HsCard = HsInfo & { worldImportsUsd: number | null; indiaExportsUsd: number | null; year: number | null; children: number };

export async function getHs(code: string): Promise<HsInfo | null> {
  "use cache";
  tagged();
  if (!/^\d{4}(\d{2})?$/.test(code)) return null;
  const [r] = await rows<HsInfo>(sql`
    select code, level, parent_code as "parentCode", description, name, keywords, agmarknet_commodity as "agmarknetCommodity"
    from hs_codes where code = ${code} and tracked`);
  return r ?? null;
}

export async function getHsChildren(code: string): Promise<HsInfo[]> {
  "use cache";
  tagged();
  return rows<HsInfo>(sql`
    select code, level, parent_code as "parentCode", description, name, keywords, agmarknet_commodity as "agmarknetCommodity"
    from hs_codes where parent_code = ${code} and tracked order by code`);
}

/**
 * All tracked 4-digit products with headline numbers, for the same year the product page opens on:
 * the newest year that at least 60% of the usual reporters have filed (see latestCompleteYear).
 */
export async function getHsIndex(): Promise<HsCard[]> {
  "use cache";
  tagged();
  return rows<HsCard>(sql`
    with r as (
      select hs_code, period::int as year, count(distinct reporter_iso3) as n from trade_flows
      where freq = 'A' and flow = 'import' and partner_iso3 = 'WLD' group by hs_code, period
    ),
    y as (
      select r.hs_code, max(r.year) as year from r
      join (select hs_code, max(n) as best from r group by hs_code) b on b.hs_code = r.hs_code
      where r.n >= b.best * 0.6 group by r.hs_code
    )
    select h.code, h.level, h.parent_code as "parentCode", h.description, h.name, h.keywords, h.agmarknet_commodity as "agmarknetCommodity",
      y.year,
      (select sum(value_usd) from trade_flows f join countries c on c.iso3 = f.reporter_iso3 and not c.is_group
        where f.hs_code = h.code and f.freq = 'A' and f.flow = 'import' and f.partner_iso3 = 'WLD' and f.period = y.year::text) as "worldImportsUsd",
      (select value_usd from trade_flows f where f.hs_code = h.code and f.freq = 'A' and f.flow = 'export'
        and f.reporter_iso3 = 'IND' and f.partner_iso3 = 'WLD' and f.period = y.year::text) as "indiaExportsUsd",
      (select count(*)::int from hs_codes c where c.parent_code = h.code) as children
    from hs_codes h left join y on y.hs_code = h.code
    where h.tracked and h.level = 4 order by h.code`);
}

/** Years with importer data for this code, newest first, and the default (latest reasonably complete) year. */
export async function getTradeYears(hs: string): Promise<{ years: number[]; defaultYear: number | null }> {
  "use cache";
  tagged();
  const r = await rows<{ year: number; reporters: number }>(sql`
    select period::int as year, count(distinct reporter_iso3)::int as reporters from trade_flows
    where hs_code = ${hs} and freq = 'A' and flow = 'import' and partner_iso3 = 'WLD' group by period order by period desc`);
  return { years: r.map((x) => x.year), defaultYear: latestCompleteYear(new Map(r.map((x) => [x.year, x.reporters]))) };
}

export type MarketRow = {
  iso3: string; iso2: string | null; name: string;
  importsUsd: number; importsKg: number | null;
  /** 5-year CAGR of the market's total imports, %. */
  growthPct: number | null;
  /** Average import price this market paid, USD/kg (CIF). */
  unitValue: number | null;
  unitValueOutlier: boolean;
  /** India's share of this market, % (importer-reported, or India's exports as a fallback). */
  indiaSharePct: number | null;
  /** India's share five years earlier. */
  indiaSharePrevPct: number | null;
  indiaRank: number | null;
  indiaUsd: number | null;
  /** Where India's figure came from: the importer's own data, or India's export data (mirror). */
  indiaBasis: "importer" | "mirror" | null;
  topSupplier: { iso3: string; name: string; sharePct: number } | null;
};

type Agg = { reporter: string; partner: string; period: string; value: number; kg: number | null };

/** Ranked import markets for one code and year, with India's position in each. */
export async function getMarkets(hs: string, year: number): Promise<MarketRow[]> {
  "use cache";
  tagged();
  const y = String(year), y5 = String(year - 5);

  const [world, bilateral, indiaX, names] = await Promise.all([
    rows<Agg>(sql`
      select reporter_iso3 as reporter, partner_iso3 as partner, period, value_usd as value, net_weight_kg as kg
      from trade_flows f join countries c on c.iso3 = f.reporter_iso3 and not c.is_group
      where hs_code = ${hs} and freq = 'A' and flow = 'import' and partner_iso3 = 'WLD' and period in (${y}, ${y5})`),
    // Importer-reported imports by supplier, for India's share/rank and the top supplier.
    rows<Agg>(sql`
      select reporter_iso3 as reporter, partner_iso3 as partner, period, value_usd as value, net_weight_kg as kg
      from trade_flows f join countries c on c.iso3 = f.partner_iso3 and not c.is_group
      where hs_code = ${hs} and freq = 'A' and flow = 'import' and partner_iso3 <> 'WLD' and period in (${y}, ${y5})`),
    // India's own exports by destination (FOB), used when the importer's bilateral data is missing.
    rows<Agg>(sql`
      select reporter_iso3 as reporter, partner_iso3 as partner, period, value_usd as value, net_weight_kg as kg
      from trade_flows where hs_code = ${hs} and freq = 'A' and flow = 'export' and reporter_iso3 = 'IND'
        and partner_iso3 <> 'WLD' and period in (${y}, ${y5})`),
    rows<{ iso3: string; iso2: string | null; name: string }>(sql`select iso3, iso2, name from countries`),
  ]);
  const country = new Map(names.map((n) => [n.iso3, n]));

  const total = new Map<string, Agg>(), totalPrev = new Map<string, number>();
  for (const w of world) {
    if (w.period === y) total.set(w.reporter, w);
    else totalPrev.set(w.reporter, w.value);
  }

  const bySupplier = new Map<string, { key: string; value: number }[]>(); // importer → suppliers (year y)
  const indiaPrev = new Map<string, number>();
  const reportedPrev = new Set<string>(); // importers with any by-supplier data five years earlier
  for (const b of bilateral) {
    if (b.period === y) {
      const list = bySupplier.get(b.reporter) ?? [];
      list.push({ key: b.partner, value: b.value });
      bySupplier.set(b.reporter, list);
    } else {
      reportedPrev.add(b.reporter);
      if (b.partner === "IND") indiaPrev.set(b.reporter, b.value);
    }
  }
  const mirror = new Map<string, number>(), mirrorPrev = new Map<string, number>();
  for (const x of indiaX) (x.period === y ? mirror : mirrorPrev).set(x.partner, x.value);

  const out: MarketRow[] = [];
  for (const [iso3, w] of total) {
    if (iso3 === "IND") continue; // India isn't an export market for India
    const c = country.get(iso3);
    const suppliers = bySupplier.get(iso3);
    const fromIndia = suppliers?.find((s) => s.key === "IND")?.value;
    let indiaUsd: number | null = null, basis: MarketRow["indiaBasis"] = null, rank: number | null = null;
    if (suppliers?.length) {
      indiaUsd = fromIndia ?? 0;
      basis = "importer";
      rank = fromIndia ? rankOf(suppliers, "IND") : null;
    } else if (mirror.has(iso3)) {
      indiaUsd = mirror.get(iso3)!;
      basis = "mirror";
    }
    const prevTotal = totalPrev.get(iso3);
    // Compare like with like: importer data with importer data, India's exports with India's exports.
    const prevIndia = basis === "importer" ? (reportedPrev.has(iso3) ? (indiaPrev.get(iso3) ?? 0) : null)
      : basis === "mirror" ? (mirrorPrev.get(iso3) ?? null) : null;
    const top = suppliers?.length ? [...suppliers].sort((a, b) => b.value - a.value)[0] : null;
    out.push({
      iso3, iso2: c?.iso2 ?? null, name: c?.name ?? iso3,
      importsUsd: w.value, importsKg: w.kg,
      growthPct: cagr(prevTotal, w.value, 5),
      unitValue: unitValue(w.value, w.kg),
      unitValueOutlier: false,
      indiaSharePct: indiaUsd === null ? null : Math.min(100, sharePct(indiaUsd, w.value) ?? 0),
      indiaSharePrevPct: prevIndia === null ? null : sharePct(prevIndia, prevTotal),
      indiaRank: rank,
      indiaUsd,
      indiaBasis: basis,
      topSupplier: top ? { iso3: top.key, name: country.get(top.key)?.name ?? top.key, sharePct: sharePct(top.value, w.value) ?? 0 } : null,
    });
  }
  const outliers = outlierKeys(out.map((r) => ({ key: r.iso3, uv: r.unitValue })));
  for (const r of out) r.unitValueOutlier = outliers.has(r.iso3);
  return out.sort((a, b) => b.importsUsd - a.importsUsd);
}

export type PriceBenchRow = {
  iso3: string; iso2: string | null; name: string;
  /** What this market paid for India's goods, USD/kg (CIF, importer-reported). */
  indiaUv: number | null;
  /** What it paid on average for everyone's, USD/kg. */
  avgUv: number | null;
  /** Cheapest of the 3 biggest other suppliers, USD/kg. */
  competitor: { iso3: string; name: string; uv: number } | null;
  indiaKg: number | null;
};

/** Price Benchmark: the $/kg each destination pays India vs other suppliers, for the year. */
export async function getPriceBenchmark(hs: string, year: number, limit = 15): Promise<PriceBenchRow[]> {
  "use cache";
  tagged();
  const y = String(year);
  const [bilateral, world, names] = await Promise.all([
    rows<Agg>(sql`
      select reporter_iso3 as reporter, partner_iso3 as partner, period, value_usd as value, net_weight_kg as kg
      from trade_flows f join countries c on c.iso3 = f.partner_iso3 and not c.is_group
      where hs_code = ${hs} and freq = 'A' and flow = 'import' and partner_iso3 <> 'WLD' and period = ${y}`),
    rows<Agg>(sql`
      select reporter_iso3 as reporter, partner_iso3 as partner, period, value_usd as value, net_weight_kg as kg
      from trade_flows where hs_code = ${hs} and freq = 'A' and flow = 'import' and partner_iso3 = 'WLD' and period = ${y}`),
    rows<{ iso3: string; iso2: string | null; name: string }>(sql`select iso3, iso2, name from countries`),
  ]);
  const country = new Map(names.map((n) => [n.iso3, n]));
  const worldBy = new Map(world.map((w) => [w.reporter, w]));
  const byImporter = new Map<string, Agg[]>();
  for (const b of bilateral) byImporter.set(b.reporter, [...(byImporter.get(b.reporter) ?? []), b]);

  const out: PriceBenchRow[] = [];
  for (const [iso3, list] of byImporter) {
    if (iso3 === "IND") continue; // India re-importing its own goods isn't a destination
    const india = list.find((b) => b.partner === "IND");
    if (!india) continue;
    const indiaUv = unitValue(india.value, india.kg);
    if (indiaUv === null) continue;
    const others = list.filter((b) => b.partner !== "IND").sort((a, b) => b.value - a.value).slice(0, 3)
      .map((b) => ({ iso3: b.partner, name: country.get(b.partner)?.name ?? b.partner, uv: unitValue(b.value, b.kg) }))
      .filter((b): b is { iso3: string; name: string; uv: number } => b.uv !== null);
    const w = worldBy.get(iso3);
    out.push({
      iso3, iso2: country.get(iso3)?.iso2 ?? null, name: country.get(iso3)?.name ?? iso3,
      indiaUv, avgUv: w ? unitValue(w.value, w.kg) : null,
      competitor: others.length ? others.reduce((a, b) => (b.uv < a.uv ? b : a)) : null,
      indiaKg: india.kg,
    });
  }
  // Drop junk prices (reporting errors) before showing them.
  const bad = outlierKeys(out.map((r) => ({ key: r.iso3, uv: r.indiaUv })));
  return out.filter((r) => !bad.has(r.iso3)).sort((a, b) => (b.indiaKg ?? 0) - (a.indiaKg ?? 0)).slice(0, limit);
}

export type PriceTrendPoint = { year: number; indiaFob: number | null; worldCif: number | null; /** India's exports to the World, USD (FOB). */ indiaUsd: number | null };

/** India's export price (FOB, India-reported) vs the world's average import price (CIF), USD/kg per year. */
export async function getPriceTrend(hs: string): Promise<PriceTrendPoint[]> {
  "use cache";
  tagged();
  const r = await rows<{ year: number; india_v: number | null; india_kg: number | null; world_v: number | null; world_kg: number | null }>(sql`
    select period::int as year,
      sum(value_usd) filter (where flow = 'export' and reporter_iso3 = 'IND') as india_v,
      sum(net_weight_kg) filter (where flow = 'export' and reporter_iso3 = 'IND') as india_kg,
      sum(value_usd) filter (where flow = 'import' and c.is_group is false and net_weight_kg > 0) as world_v,
      sum(net_weight_kg) filter (where flow = 'import' and c.is_group is false and net_weight_kg > 0) as world_kg
    from trade_flows f left join countries c on c.iso3 = f.reporter_iso3
    where hs_code = ${hs} and freq = 'A' and partner_iso3 = 'WLD' group by period order by period`);
  return r.map((x) => ({
    year: x.year,
    indiaFob: x.india_v ? unitValue(x.india_v, x.india_kg) : null,
    indiaUsd: x.india_v,
    worldCif: x.world_v ? unitValue(x.world_v, x.world_kg) : null,
  }));
}

export type MonthPoint = { period: string; valueUsd: number; kg: number | null };

/** India's monthly exports of this code to the World (last 24 months available). */
export async function getIndiaMonthly(hs: string): Promise<MonthPoint[]> {
  "use cache";
  tagged();
  return rows<MonthPoint>(sql`
    select period, value_usd as "valueUsd", net_weight_kg as kg from trade_flows
    where hs_code = ${hs} and freq = 'M' and flow = 'export' and reporter_iso3 = 'IND' and partner_iso3 = 'WLD'
    order by period desc limit 24`).then((r) => r.reverse());
}

/** The latest successful Comtrade run, for "Data as of". */
export async function getTradeFreshness(): Promise<{ fetchedAt: string | null }> {
  "use cache";
  tagged();
  const [r] = await rows<{ t: string | null }>(sql`select max(fetched_at)::text as t from trade_flows`);
  return { fetchedAt: r?.t ?? null };
}

export type HsSearchItem = { code: string; name: string; keywords: string[]; level: number; description: string; parent: string | null };

/** Search entries for the command menu: every tracked code (4- and 6-digit). */
export async function getHsSearchIndex(): Promise<HsSearchItem[]> {
  "use cache";
  tagged();
  return rows<HsSearchItem>(sql`
    select h.code, coalesce(h.name, h.description) as name, h.description, coalesce(p.name, p.description) as parent,
      case when h.level = 4 then h.keywords else p.keywords end as keywords, h.level
    from hs_codes h left join hs_codes p on p.code = h.parent_code
    where h.tracked order by h.code`);
}

// ---------------------------------------------------------------------------------------------
// Phase 2: Duty Check (WITS), FX (Frankfurter) and the mandi link for the Profit Calculator.

export const TARIFF_SOURCE_NAME = "WITS (UNCTAD TRAINS)";
export const FX_SOURCE_NAME = "Frankfurter (ECB)";

export type DutyRate = {
  hs6: string; description: string; year: number;
  ratePct: number; minRatePct: number | null; maxRatePct: number | null;
  /** Every tariff line is a specific duty (an amount per kg/unit), so there is no % to show. */
  specificOnly: boolean;
  /** Some lines are specific duties and aren't in the average. */
  hasSpecific: boolean;
};
export type DutyLine = { hs6: string; description: string; mfn: DutyRate | null; india: DutyRate | null };
export type DutySummary = {
  iso3: string;
  /** Latest year's MFN range across the product's 6-digit codes, %. null when WITS has nothing. */
  mfnMin: number | null; mfnMax: number | null; year: number | null;
  /** True when some code has an India-specific (preferential) rate in WITS. */
  hasIndiaRate: boolean;
};

type TariffRow = {
  importer: string; exporter: string; hs6: string; description: string; year: number;
  rate: number; min: number | null; max: number | null; lines: number | null; na: number | null;
};

const toRate = (r: TariffRow): DutyRate => ({
  hs6: r.hs6, description: r.description, year: r.year, ratePct: r.rate, minRatePct: r.min, maxRatePct: r.max,
  specificOnly: !!r.lines && (r.na ?? 0) >= r.lines, hasSpecific: (r.na ?? 0) > 0,
});

/** Latest rate per importer × exporter × 6-digit code for a product (4-digit: all its 6-digit codes). */
async function latestTariffs(hs: string, importer?: string): Promise<TariffRow[]> {
  return rows<TariffRow>(sql`
    select distinct on (t.importer_iso3, t.exporter_iso3, t.hs6)
      t.importer_iso3 as importer, t.exporter_iso3 as exporter, t.hs6, h.description, t.year,
      t.rate_pct as rate, t.min_rate_pct as min, t.max_rate_pct as max, t.lines, t.na_lines as na
    from tariffs t join hs_codes h on h.code = t.hs6
    where (t.hs6 = ${hs} or h.parent_code = ${hs}) and t.source = 'wits'
      ${importer ? sql`and t.importer_iso3 = ${importer}` : sql``}
    order by t.importer_iso3, t.exporter_iso3, t.hs6, t.year desc`);
}

/** Duty range per importing country, for the Market Finder column. */
export async function getDutySummaries(hs: string): Promise<Record<string, DutySummary>> {
  "use cache";
  tagged();
  const out: Record<string, DutySummary> = {};
  for (const r of await latestTariffs(hs)) {
    const d = (out[r.importer] ??= { iso3: r.importer, mfnMin: null, mfnMax: null, year: null, hasIndiaRate: false });
    if (r.exporter === "IND") { d.hasIndiaRate = true; continue; }
    if (r.lines && (r.na ?? 0) >= r.lines) continue; // specific duty only: no % to include
    d.mfnMin = d.mfnMin === null ? r.rate : Math.min(d.mfnMin, r.rate);
    d.mfnMax = d.mfnMax === null ? r.rate : Math.max(d.mfnMax, r.rate);
    d.year = Math.max(d.year ?? 0, r.year);
  }
  return out;
}

/** Duty Check: every 6-digit code of the product, MFN vs India-specific rate, for one destination. */
export async function getDutyDetail(hs: string, importer: string): Promise<DutyLine[]> {
  "use cache";
  tagged();
  const [rates, codes] = await Promise.all([
    latestTariffs(hs, importer),
    rows<{ code: string; description: string }>(sql`
      select code, description from hs_codes where (code = ${hs} or parent_code = ${hs}) and level = 6 and tracked order by code`),
  ]);
  return codes.map((c) => {
    const mfn = rates.find((r) => r.hs6 === c.code && r.exporter === "MFN");
    const india = rates.find((r) => r.hs6 === c.code && r.exporter === "IND");
    return { hs6: c.code, description: c.description, mfn: mfn ? toRate(mfn) : null, india: india ? toRate(india) : null };
  });
}

/** Countries with any tariff data for this product, for the destination picker. */
export async function getDutyCountries(hs: string): Promise<{ iso3: string; iso2: string | null; name: string }[]> {
  "use cache";
  tagged();
  return rows(sql`
    select distinct c.iso3, c.iso2, c.name from tariffs t join hs_codes h on h.code = t.hs6
    join countries c on c.iso3 = t.importer_iso3
    where (t.hs6 = ${hs} or h.parent_code = ${hs}) and t.source = 'wits' order by c.name`);
}

export type Fx = { rate: number; date: string } | null;

/** Latest USD → INR rate. */
export async function getUsdInr(): Promise<Fx> {
  "use cache";
  tagged();
  const [r] = await rows<{ rate: number; date: string }>(sql`
    select rate, date::text as date from fx_rates where base = 'USD' and quote = 'INR' order by date desc limit 1`);
  return r ?? null;
}

export type MandiRef = { slug: string; name: string; date: string; avgModal: number; markets: number };

/** The latest India-wide average modal price (₹/quintal) among these mandi commodities. */
export async function getMandiReference(slugs: string[]): Promise<MandiRef | null> {
  "use cache";
  cacheLife("mandi");
  cacheTag("prices");
  if (!slugs.length) return null;
  const [r] = await rows<MandiRef>(sql`
    with c as (select id, slug, name from commodities where slug in (${sql.join(slugs.map((s) => sql`${s}`), sql`, `)})),
    latest as (select p.commodity_id, max(p.arrival_date) as d from prices p join c on c.id = p.commodity_id group by p.commodity_id)
    select c.slug, c.name, l.d::text as date, avg(p.modal_price) as "avgModal", count(distinct p.market_id)::int as markets
    from latest l join c on c.id = l.commodity_id join prices p on p.commodity_id = l.commodity_id and p.arrival_date = l.d
    group by c.slug, c.name, l.d order by l.d desc, markets desc limit 1`);
  return r ?? null;
}

// ---------------------------------------------------------------------------------------------
// Phase 3: country pages, "who imports X from India" pages, compliance checklist.
// India's exports by destination are India's own data (FOB). A destination's market size is that
// country's own import data (CIF); India's share there uses the importer's figure for imports from India.

export type CountryInfo = { iso3: string; iso2: string | null; name: string };

export async function getCountry(iso3: string): Promise<CountryInfo | null> {
  "use cache";
  tagged();
  if (!/^[A-Z]{3}$/.test(iso3)) return null;
  const [r] = await rows<CountryInfo>(sql`select iso3, iso2, name from countries where iso3 = ${iso3} and not is_group`);
  return r ?? null;
}

/** Latest year of India's export data by destination. */
async function indiaExportYear(): Promise<number | null> {
  const [r] = await rows<{ y: number | null }>(sql`
    select max(period)::int as y from trade_flows where freq = 'A' and flow = 'export' and reporter_iso3 = 'IND' and partner_iso3 <> 'WLD'`);
  return r?.y ?? null;
}

export type CountryCard = CountryInfo & { usd: number; prevUsd: number | null; products: number };

/** Every destination of India's tracked farm exports in the latest year, biggest first. */
export async function getCountryIndex(): Promise<{ year: number | null; countries: CountryCard[] }> {
  "use cache";
  tagged();
  const year = await indiaExportYear();
  if (!year) return { year, countries: [] };
  const countries = await rows<CountryCard>(sql`
    select c.iso3, c.iso2, c.name,
      sum(f.value_usd) filter (where f.period = ${String(year)}) as usd,
      sum(f.value_usd) filter (where f.period = ${String(year - 1)}) as "prevUsd",
      count(distinct f.hs_code) filter (where f.period = ${String(year)} and f.value_usd > 0)::int as products
    from trade_flows f join hs_codes h on h.code = f.hs_code and h.level = 4 and h.tracked
    join countries c on c.iso3 = f.partner_iso3 and not c.is_group
    where f.freq = 'A' and f.flow = 'export' and f.reporter_iso3 = 'IND' and f.period in (${String(year)}, ${String(year - 1)})
    group by c.iso3, c.iso2, c.name
    having sum(f.value_usd) filter (where f.period = ${String(year)}) > 0
    order by usd desc`);
  return { year, countries };
}

export type CountryProduct = {
  code: string; name: string;
  /** India's exports to this country, USD (FOB), and the year before. */
  indiaUsd: number; prevUsd: number | null; kg: number | null;
  /** This country's total imports of the product, USD (CIF), same year; null if it didn't report. */
  marketUsd: number | null;
  /** India's share of those imports, as the importer reported them, %. */
  indiaSharePct: number | null;
  /** Average MFN duty across the product's 6-digit codes, %, and the WITS year. */
  dutyAvg: number | null; dutyMin: number | null; dutyMax: number | null; dutyYear: number | null;
};

export type CountryProfile = {
  year: number | null;
  /** India's tracked farm exports to this country per year, USD (FOB). */
  trend: { year: number; usd: number }[];
  products: CountryProduct[];
  /** Where this country ranks among India's destinations, latest year. */
  rank: number | null; destinations: number;
  /** Year of the newest WITS rate in the duty profile. */
  dutyYear: number | null;
};

export async function getCountryProfile(iso3: string): Promise<CountryProfile> {
  "use cache";
  tagged();
  const year = await indiaExportYear();
  if (!year) return { year, trend: [], products: [], rank: null, destinations: 0, dutyYear: null };
  const y = String(year), py = String(year - 1);
  const [trend, products, duty, ranks] = await Promise.all([
    rows<{ year: number; usd: number }>(sql`
      select f.period::int as year, sum(f.value_usd) as usd from trade_flows f join hs_codes h on h.code = f.hs_code and h.level = 4 and h.tracked
      where f.freq = 'A' and f.flow = 'export' and f.reporter_iso3 = 'IND' and f.partner_iso3 = ${iso3} group by 1 order by 1`),
    rows<Omit<CountryProduct, "dutyAvg" | "dutyMin" | "dutyMax" | "dutyYear" | "indiaSharePct"> & { fromIndiaUsd: number | null }>(sql`
      select h.code, coalesce(h.name, h.description) as name,
        sum(f.value_usd) filter (where f.period = ${y} and f.flow = 'export') as "indiaUsd",
        sum(f.value_usd) filter (where f.period = ${py} and f.flow = 'export') as "prevUsd",
        sum(f.net_weight_kg) filter (where f.period = ${y} and f.flow = 'export') as kg,
        (select value_usd from trade_flows m where m.hs_code = h.code and m.freq = 'A' and m.flow = 'import'
          and m.reporter_iso3 = ${iso3} and m.partner_iso3 = 'WLD' and m.period = ${y}) as "marketUsd",
        (select value_usd from trade_flows m where m.hs_code = h.code and m.freq = 'A' and m.flow = 'import'
          and m.reporter_iso3 = ${iso3} and m.partner_iso3 = 'IND' and m.period = ${y}) as "fromIndiaUsd"
      from trade_flows f join hs_codes h on h.code = f.hs_code and h.level = 4 and h.tracked
      where f.freq = 'A' and f.reporter_iso3 = 'IND' and f.partner_iso3 = ${iso3} and f.flow = 'export' and f.period in (${y}, ${py})
      group by h.code, h.name, h.description
      having sum(f.value_usd) filter (where f.period = ${y}) > 0
      order by "indiaUsd" desc`),
    // Latest MFN rate per 6-digit code, averaged per 4-digit product. Specific-only codes have no % and are left out.
    rows<{ code: string; avg: number; min: number; max: number; year: number }>(sql`
      with t as (
        select distinct on (t.hs6) t.hs6, t.rate_pct, t.year, t.lines, t.na_lines
        from tariffs t where t.importer_iso3 = ${iso3} and t.exporter_iso3 = 'MFN' and t.source = 'wits'
        order by t.hs6, t.year desc)
      select h.parent_code as code, avg(t.rate_pct) as avg, min(t.rate_pct) as min, max(t.rate_pct) as max, max(t.year)::int as year
      from t join hs_codes h on h.code = t.hs6
      where not (t.lines is not null and coalesce(t.na_lines, 0) >= t.lines)
      group by h.parent_code`),
    rows<{ iso3: string; rank: number; n: number }>(sql`
      with d as (
        select f.partner_iso3 as iso3, sum(f.value_usd) as usd from trade_flows f
        join hs_codes h on h.code = f.hs_code and h.level = 4 and h.tracked
        join countries c on c.iso3 = f.partner_iso3 and not c.is_group
        where f.freq = 'A' and f.flow = 'export' and f.reporter_iso3 = 'IND' and f.period = ${y} group by 1 having sum(f.value_usd) > 0)
      select iso3, (rank() over (order by usd desc))::int as rank, (count(*) over ())::int as n from d`),
  ]);
  const dutyBy = new Map(duty.map((d) => [d.code, d]));
  const me = ranks.find((r) => r.iso3 === iso3);
  return {
    year, trend, rank: me?.rank ?? null, destinations: ranks[0]?.n ?? 0,
    dutyYear: duty.length ? Math.max(...duty.map((d) => d.year)) : null,
    products: products.map(({ fromIndiaUsd, ...p }) => {
      const d = dutyBy.get(p.code);
      return {
        ...p,
        indiaSharePct: fromIndiaUsd != null && p.marketUsd ? sharePct(fromIndiaUsd, p.marketUsd) : null,
        dutyAvg: d?.avg ?? null, dutyMin: d?.min ?? null, dutyMax: d?.max ?? null, dutyYear: d?.year ?? null,
      };
    }),
  };
}

export type IndiaBuyer = CountryInfo & { usd: number; prevUsd: number | null; kg: number | null; unitValue: number | null };

/** "Who imports <product> from India": India's exports of one product by destination, latest year (FOB). */
export async function getIndiaBuyers(hs: string): Promise<{ year: number | null; totalUsd: number | null; buyers: IndiaBuyer[] }> {
  "use cache";
  tagged();
  const [yr] = await rows<{ y: number | null }>(sql`
    select max(period)::int as y from trade_flows where hs_code = ${hs} and freq = 'A' and flow = 'export' and reporter_iso3 = 'IND' and partner_iso3 <> 'WLD'`);
  const year = yr?.y ?? null;
  if (!year) return { year, totalUsd: null, buyers: [] };
  const y = String(year), py = String(year - 1);
  const [list, total] = await Promise.all([
    rows<Omit<IndiaBuyer, "unitValue">>(sql`
      select c.iso3, c.iso2, c.name,
        sum(f.value_usd) filter (where f.period = ${y}) as usd,
        sum(f.value_usd) filter (where f.period = ${py}) as "prevUsd",
        sum(f.net_weight_kg) filter (where f.period = ${y}) as kg
      from trade_flows f join countries c on c.iso3 = f.partner_iso3 and not c.is_group
      where f.hs_code = ${hs} and f.freq = 'A' and f.flow = 'export' and f.reporter_iso3 = 'IND' and f.period in (${y}, ${py})
      group by c.iso3, c.iso2, c.name having sum(f.value_usd) filter (where f.period = ${y}) > 0
      order by usd desc`),
    rows<{ usd: number | null }>(sql`
      select value_usd as usd from trade_flows where hs_code = ${hs} and freq = 'A' and flow = 'export'
        and reporter_iso3 = 'IND' and partner_iso3 = 'WLD' and period = ${y}`),
  ]);
  return {
    year,
    totalUsd: total[0]?.usd ?? list.reduce((s, b) => s + b.usd, 0),
    buyers: list.map((b) => ({ ...b, unitValue: unitValue(b.usd, b.kg) })),
  };
}

export type ComplianceRow = {
  id: number; hsPrefix: string; countryIso3: string | null; docName: string; authority: string;
  link: string | null; notes: string | null; sortOrder: number; updatedAt: string;
};

/** The whole checklist (a few hundred rows); pages filter it with matchCompliance. Admin edits revalidate the tag. */
export async function getComplianceRows(): Promise<ComplianceRow[]> {
  "use cache";
  cacheLife("trade");
  cacheTag("compliance");
  return rows<ComplianceRow>(sql`
    select id, hs_prefix as "hsPrefix", country_iso3 as "countryIso3", doc_name as "docName", authority, link, notes,
      sort_order as "sortOrder", updated_at::text as "updatedAt"
    from compliance_requirements order by sort_order, doc_name`);
}

export type FxTable = {
  /** Latest USD → quote rate per currency, and the day it is from. */
  latest: Record<string, number>;
  date: Record<string, string>;
  /** Yearly and monthly average USD → quote rates ("2025", "202503"), where daily history exists (ECB currencies). */
  avg: Record<string, Record<string, number>>;
};

/** Every currency we have, for the currency switch. Currencies with daily history (ECB) also carry yearly and monthly averages. */
export async function getFxTable(): Promise<FxTable> {
  "use cache";
  tagged();
  const latest = await rows<{ quote: string; rate: number; date: string }>(sql`
    select distinct on (quote) quote, rate, date::text as date from fx_rates where base = 'USD' and date >= current_date - 30 order by quote, date desc`);
  const avgs = await rows<{ quote: string; p: string; rate: number }>(sql`
    with h as (select quote from fx_rates where base = 'USD' and date < current_date - 400 group by quote having count(*) > 200)
    select quote, to_char(date, 'YYYY') as p, avg(rate) as rate from fx_rates where base = 'USD' and quote in (select quote from h) group by 1, 2
    union all
    select quote, to_char(date, 'YYYYMM') as p, avg(rate) as rate from fx_rates where base = 'USD' and date >= '2019-01-01'
      and quote in (select quote from h) group by 1, 2`);
  const out: FxTable = { latest: {}, date: {}, avg: {} };
  for (const r of latest) {
    out.latest[r.quote] = Number(r.rate);
    out.date[r.quote] = r.date;
  }
  for (const r of avgs) (out.avg[r.quote] ??= {})[r.p] = Number(Number(r.rate).toPrecision(6));
  return out;
}

export type HsChild = { code: string; parent: string; description: string; indiaUsd: number | null };

/**
 * Every tracked 6-digit code with India's exports in its parent heading's card year, biggest first.
 * The catalogue shows the top ones on each 4-digit card and makes all of them searchable.
 */
export async function getSubcodeIndex(): Promise<HsChild[]> {
  "use cache";
  tagged();
  return rows<HsChild>(sql`
    with r as (
      select hs_code, period::int as year, count(distinct reporter_iso3) as n from trade_flows
      where freq = 'A' and flow = 'import' and partner_iso3 = 'WLD' and length(hs_code) = 4 group by hs_code, period
    ),
    y as (
      select r.hs_code, max(r.year) as year from r
      join (select hs_code, max(n) as best from r group by hs_code) b on b.hs_code = r.hs_code
      where r.n >= b.best * 0.6 group by r.hs_code
    )
    select h.code, h.parent_code as parent, h.description,
      (select value_usd from trade_flows f where f.hs_code = h.code and f.freq = 'A' and f.flow = 'export'
        and f.reporter_iso3 = 'IND' and f.partner_iso3 = 'WLD' and f.period = y.year::text) as "indiaUsd"
    from hs_codes h join y on y.hs_code = h.parent_code
    where h.tracked and h.level = 6
    order by "indiaUsd" desc nulls last, h.code`);
}
