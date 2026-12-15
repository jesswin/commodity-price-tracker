/**
 * World Bank WITS tariff client (UNCTAD TRAINS, documented SDMX REST API, no key).
 *   GET https://wits.worldbank.org/API/V1/SDMX/V21/rest/data/DF_WITS_Tariff_TRAINS/
 *       A.{reporter}.{partner}.{product[+product…]}.reported/?startperiod=YYYY&endperiod=YYYY
 * Reporter and partner are ISO numeric codes; partner "000" = all partners, which returns the MFN rate.
 * Wildcards are refused (HTTP 413), and URLs with more than ~20 products are rejected (HTTP 400).
 * "No data" is HTTP 404 with the body "NoRecordsFound".
 */

export const WITS_DATA = "https://wits.worldbank.org/API/V1/SDMX/V21/rest/data/DF_WITS_Tariff_TRAINS";
export const WITS_MAX_PRODUCTS = 20;
export const WITS_SPACING_MS = 1_500;
export const PARTNER_ALL = "000";
export const PARTNER_INDIA = "356";

export type WitsQuery = { reporter: string; partner: string; products: string[]; startYear: number; endYear: number };

export function buildWitsUrl(q: WitsQuery): URL {
  const key = ["A", q.reporter, q.partner, q.products.join("+"), "reported"].join(".");
  const url = new URL(`${WITS_DATA}/${key}/`);
  url.searchParams.set("startperiod", String(q.startYear));
  url.searchParams.set("endperiod", String(q.endYear));
  return url;
}

export type WitsRate = {
  reporter: string; partner: string; hs6: string; year: number;
  /** Simple average of the ad-valorem lines, %. */
  ratePct: number;
  tariffType: "MFN" | "PREF";
  minRatePct: number | null; maxRatePct: number | null;
  lines: number | null;
  /** Lines without an ad-valorem rate (specific duties). When it equals `lines`, ratePct means nothing. */
  naLines: number | null;
};

const attrs = (s: string) => Object.fromEntries([...s.matchAll(/<generic:Value id="(\w+)" value="([^"]*)"\s*\/>/g)].map((m) => [m[1], m[2]]));
const num = (v: string | undefined) => (v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

/** Parses SDMX-ML generic data. Skips observations that are malformed or not MFN/PREF. */
export function parseWits(xml: string): { rows: WitsRate[]; invalid: number } {
  const rows: WitsRate[] = [];
  let invalid = 0;
  for (const [, series] of xml.matchAll(/<generic:Series>([\s\S]*?)<\/generic:Series>/g)) {
    const keyPart = series.match(/<generic:SeriesKey>([\s\S]*?)<\/generic:SeriesKey>/)?.[1] ?? "";
    const key = attrs(keyPart);
    if (!key.REPORTER || !key.PARTNER || !/^\d{6}$/.test(key.PRODUCTCODE ?? "")) { invalid++; continue; }
    for (const [, obs] of series.matchAll(/<generic:Obs>([\s\S]*?)<\/generic:Obs>/g)) {
      const year = num(obs.match(/<generic:ObsDimension id="TIME_PERIOD" value="(\d{4})"/)?.[1]);
      const rate = num(obs.match(/<generic:ObsValue value="([^"]*)"/)?.[1]);
      const a = attrs(obs.match(/<generic:Attributes>([\s\S]*?)<\/generic:Attributes>/)?.[1] ?? "");
      const type = a.TARIFFTYPE === "MFN" || a.TARIFFTYPE === "PREF" ? a.TARIFFTYPE : null;
      if (year === null || rate === null || rate < 0 || rate > 1000 || !type) { invalid++; continue; }
      rows.push({
        reporter: key.REPORTER, partner: key.PARTNER, hs6: key.PRODUCTCODE, year, ratePct: Math.round(rate * 1000) / 1000,
        tariffType: type, minRatePct: num(a.MIN_RATE), maxRatePct: num(a.MAX_RATE), lines: num(a.TOTALNOOFLINES), naLines: num(a.NBR_NA_LINES),
      });
    }
  }
  return { rows, invalid };
}

export class WitsError extends Error {
  constructor(message: string, readonly retryable: boolean, readonly status?: number) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One call with retries. Returns [] for "no records". Throws a non-retryable error on 400/413 (caller splits). */
export async function fetchWits(q: WitsQuery): Promise<WitsRate[]> {
  const url = buildWitsUrl(q);
  let lastErr: unknown;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(url, { headers: { Accept: "application/xml" }, signal: AbortSignal.timeout(120_000), cache: "no-store" });
      const body = await res.text();
      if (res.status === 404 && body.includes("NoRecordsFound")) return [];
      if (res.status === 429) {
        await sleep(Math.min(Number(res.headers.get("retry-after")) * 1000 || 15_000 * attempt, 60_000));
        throw new WitsError("HTTP 429", true, 429);
      }
      if (res.status === 400 || res.status === 413) throw new WitsError(`WITS: HTTP ${res.status} (request too large)`, false, res.status);
      if (!res.ok) throw new WitsError(`WITS: HTTP ${res.status}`, res.status >= 500, res.status);
      if (!body.includes("GenericData")) throw new WitsError("WITS: unexpected response body", true, res.status);
      return parseWits(body).rows;
    } catch (err) {
      lastErr = err;
      if (err instanceof WitsError && !err.retryable) break;
      if (attempt < 4) await sleep(3000 * 2 ** (attempt - 1) + Math.random() * 500);
    }
  }
  throw lastErr instanceof WitsError ? lastErr : new WitsError(String(lastErr), true);
}
