import { z } from "zod";

/**
 * UN Comtrade client (documented API only).
 *
 * - With COMTRADE_API_KEY: the data API (header Ocp-Apim-Subscription-Key), up to 12 periods and
 *   100k rows per call; the free tier allows ~500 calls a day.
 * - Without a key: Comtrade's public preview API (1 period, 500 rows per call), for local development.
 *
 * TODO(licence): the Comtrade free tier is licensed for internal use only. A public launch needs a
 * paid Comtrade subscription that permits redistribution. See README "Export markets".
 */

export const COMTRADE_REFERENCE = "https://comtradeapi.un.org/files/v1/app/reference";
const DATA_BASE = "https://comtradeapi.un.org/data/v1/get/C";
const PREVIEW_BASE = "https://comtradeapi.un.org/public/v1/preview/C";

export type ComtradeMode = "keyed" | "preview";

/** What a single call may ask for, per mode. */
export const LIMITS: Record<ComtradeMode, { maxRecords: number; maxPeriods: number; spacingMs: number }> = {
  keyed: { maxRecords: 100_000, maxPeriods: 12, spacingMs: 1_100 },
  preview: { maxRecords: 500, maxPeriods: 1, spacingMs: 2_000 },
};

export type ComtradeQuery = {
  freq: "A" | "M";
  flow: "M" | "X";
  /** Comtrade reporter codes; omitted = all reporters. */
  reporters?: number[];
  /** Comtrade partner codes; 0 = World; omitted = all partners (World included). */
  partners?: number[];
  hs: string[];
  periods: string[];
};

export function modeFromEnv(): ComtradeMode {
  return process.env.COMTRADE_API_KEY ? "keyed" : "preview";
}

export function buildUrl(q: ComtradeQuery, mode: ComtradeMode): URL {
  const url = new URL(`${mode === "keyed" ? DATA_BASE : PREVIEW_BASE}/${q.freq}/HS`);
  const p = url.searchParams;
  if (q.reporters?.length) p.set("reporterCode", q.reporters.join(","));
  if (q.partners?.length) p.set("partnerCode", q.partners.join(","));
  p.set("period", q.periods.join(","));
  p.set("cmdCode", q.hs.join(","));
  p.set("flowCode", q.flow);
  // Totals only: all customs procedures, all transport modes, no second partner. Otherwise
  // the same trade is returned several times and would be double counted.
  p.set("customsCode", "C00");
  p.set("motCode", "0");
  p.set("partner2Code", "0");
  if (mode === "keyed") p.set("maxRecords", String(LIMITS.keyed.maxRecords));
  p.set("includeDesc", "false");
  return url;
}

const num = z.number().nullish();
export const ComtradeRecordSchema = z.object({
  freqCode: z.string(),
  period: z.union([z.string(), z.number()]).transform(String),
  reporterCode: z.number(),
  partnerCode: z.number(),
  partner2Code: z.number().nullish(),
  flowCode: z.string(),
  cmdCode: z.string(),
  customsCode: z.string().nullish(),
  motCode: z.number().nullish(),
  primaryValue: num,
  qty: num,
  qtyUnitCode: num,
  netWgt: num,
});
export type ComtradeRecord = z.infer<typeof ComtradeRecordSchema>;

const ResponseSchema = z.object({
  count: z.number().optional(),
  data: z.array(z.unknown()).nullish(),
  error: z.string().nullish(),
});

/** One cleaned row, still keyed by Comtrade codes (mapping to ISO3 happens against the countries table). */
export type ParsedFlow = {
  reporterCode: number;
  partnerCode: number;
  hsCode: string;
  flow: "export" | "import";
  freq: "A" | "M";
  period: string;
  valueUsd: number;
  qty: number | null;
  qtyUnit: string | null;
  netWeightKg: number | null;
};

const QTY_UNIT_KG = 8;
const pos = (n: number | null | undefined) => (n !== null && n !== undefined && Number.isFinite(n) && n > 0 ? n : null);

/**
 * Turns raw records into rows we store. Drops rows that aren't totals, have no positive value,
 * or have an unknown flow. Zero / negative quantities become "missing", never 0 (they would make
 * unit values look like junk).
 */
export function parseRecords(raw: unknown[], qtyUnits: Map<number, string> = new Map()): { rows: ParsedFlow[]; invalid: number } {
  const rows: ParsedFlow[] = [];
  let invalid = 0;
  for (const r of raw) {
    const p = ComtradeRecordSchema.safeParse(r);
    if (!p.success) { invalid++; continue; }
    const x = p.data;
    if ((x.partner2Code ?? 0) !== 0 || (x.customsCode ?? "C00") !== "C00" || (x.motCode ?? 0) !== 0) { invalid++; continue; }
    const value = pos(x.primaryValue);
    const flow = x.flowCode === "X" ? "export" : x.flowCode === "M" ? "import" : null;
    const freq = x.freqCode === "A" || x.freqCode === "M" ? x.freqCode : null;
    if (value === null || !flow || !freq) { invalid++; continue; }
    const unitCode = x.qtyUnitCode ?? -1;
    const qty = unitCode === -1 ? null : pos(x.qty);
    const qtyUnit = qty === null ? null : unitCode === QTY_UNIT_KG ? "kg" : (qtyUnits.get(unitCode) ?? `unit:${unitCode}`);
    // Net weight is what we use for $/kg. When it's missing but the quantity is in kg, use that.
    const netWeightKg = pos(x.netWgt) ?? (qtyUnit === "kg" ? qty : null);
    rows.push({
      reporterCode: x.reporterCode, partnerCode: x.partnerCode, hsCode: x.cmdCode, flow, freq, period: x.period,
      valueUsd: value, qty, qtyUnit, netWeightKg,
    });
  }
  return { rows, invalid };
}

export class ComtradeError extends Error {
  constructor(message: string, readonly retryable: boolean, readonly status?: number) {
    super(message);
  }
}

const MAX_ATTEMPTS = 4;
const TIMEOUT_MS = 60_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Runs one query with retries (exponential backoff, honours 429 Retry-After). Returns the raw
 * records and whether the result hit the row cap (then the caller should split the query).
 */
export async function fetchComtrade(q: ComtradeQuery, mode: ComtradeMode = modeFromEnv()): Promise<{ records: unknown[]; truncated: boolean }> {
  const url = buildUrl(q, mode);
  const headers: Record<string, string> = { Accept: "application/json" };
  if (mode === "keyed") headers["Ocp-Apim-Subscription-Key"] = process.env.COMTRADE_API_KEY!;

  let lastErr: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
      if (res.status === 429) {
        const wait = Math.min(Number(res.headers.get("retry-after")) * 1000 || 10_000 * attempt, 60_000);
        console.warn(`[comtrade] rate limited; waiting ${wait}ms`);
        await sleep(wait);
        throw new ComtradeError("HTTP 429", true, 429);
      }
      const body = await res.json().catch(() => null);
      const parsed = ResponseSchema.safeParse(body);
      if (!res.ok || !parsed.success || parsed.data.error) {
        const msg = (parsed.success && parsed.data.error) || (res.ok ? "unexpected response body" : `HTTP ${res.status}`);
        // 4xx = bad request / bad key: retrying won't help. 5xx and malformed bodies might.
        throw new ComtradeError(`Comtrade: ${msg}`, res.status >= 500 || res.ok, res.status);
      }
      const records = parsed.data.data ?? [];
      return { records, truncated: records.length >= LIMITS[mode].maxRecords };
    } catch (err) {
      lastErr = err;
      if (err instanceof ComtradeError && !err.retryable) break;
      if (attempt < MAX_ATTEMPTS) {
        const delay = 2000 * 2 ** (attempt - 1) + Math.random() * 500;
        console.warn(`[comtrade] attempt ${attempt} failed (${String(err)}); retrying in ${Math.round(delay)}ms`);
        await sleep(delay);
      }
    }
  }
  throw lastErr instanceof ComtradeError ? lastErr : new ComtradeError(String(lastErr), true);
}

/** Comtrade's reference files (HS list, partner areas, quantity units). Public, no key. */
export async function fetchReference<T>(name: "HS" | "partnerAreas" | "Reporters" | "QuantityUnits"): Promise<T[]> {
  const res = await fetch(`${COMTRADE_REFERENCE}/${name}.json`, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  if (!res.ok) throw new Error(`Comtrade reference ${name}: HTTP ${res.status}`);
  const body = (await res.json()) as { results?: T[] };
  if (!Array.isArray(body.results)) throw new Error(`Comtrade reference ${name}: unexpected shape`);
  return body.results;
}
