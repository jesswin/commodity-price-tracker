import { z } from "zod";
import { DATA_GOV_BASE_URL, ACTIVE_RESOURCE_ID } from "./config";

// Raw record as data.gov.in returns it. Prices arrive as numbers, but coerce in case they come as strings.
export const ApiRecordSchema = z.object({
  state: z.string(),
  district: z.string(),
  market: z.string(),
  commodity: z.string(),
  variety: z.string().nullish().transform((v) => v ?? ""),
  grade: z.string().nullish().transform((v) => v ?? ""),
  arrival_date: z.string(),
  min_price: z.coerce.number(),
  max_price: z.coerce.number(),
  modal_price: z.coerce.number(),
});
export type ApiRecord = z.infer<typeof ApiRecordSchema>;

const ApiPageSchema = z.object({
  total: z.coerce.number(),
  count: z.coerce.number().optional(),
  updated_date: z.string().optional(),
  records: z.array(z.unknown()),
});

export class UpstreamError extends Error {
  constructor(message: string, readonly retryable = true) {
    super(message);
  }
}

const PAGE_SIZE = 1000;
const MAX_ATTEMPTS = 4;
const TIMEOUT_MS = 30_000;

async function fetchPage(apiKey: string, resourceId: string, offset: number) {
  const url = new URL(`${DATA_GOV_BASE_URL}/${resourceId}`);
  url.searchParams.set("api-key", apiKey);
  url.searchParams.set("format", "json");
  url.searchParams.set("offset", String(offset));
  url.searchParams.set("limit", String(PAGE_SIZE));

  let lastErr: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      });
      if (res.status === 429) {
        const wait = Math.min(Number(res.headers.get("retry-after")) * 1000 || 5000 * attempt, 30_000);
        console.warn(`[api] rate limited at offset ${offset}; waiting ${wait}ms`);
        await new Promise((r) => setTimeout(r, wait));
        throw new UpstreamError(`HTTP 429 at offset ${offset}`);
      }
      // 4xx (bad key, bad resource) won't fix itself; 5xx and timeouts are worth retrying.
      if (!res.ok) throw new UpstreamError(`HTTP ${res.status} at offset ${offset}`, res.status >= 500);
      return ApiPageSchema.parse(await res.json());
    } catch (err) {
      lastErr = err;
      if (err instanceof UpstreamError && !err.retryable) break;
      if (attempt < MAX_ATTEMPTS) {
        const delay = 1000 * 2 ** (attempt - 1) + Math.random() * 250;
        console.warn(`[api] offset ${offset} attempt ${attempt} failed (${String(err)}); retrying in ${Math.round(delay)}ms`);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }
  throw new UpstreamError(`data.gov.in failed after ${MAX_ATTEMPTS} attempts: ${String(lastErr)}`);
}

export type Page = { offset: number; total: number; records: ApiRecord[]; invalid: number };

export const API_PAGE_SIZE = PAGE_SIZE;

/** Fetches and validates one page of the current snapshot. Server-only: needs DATA_GOV_API_KEY. */
export async function fetchRecordsPage(offset: number, resourceId = ACTIVE_RESOURCE_ID): Promise<Page> {
  const apiKey = process.env.DATA_GOV_API_KEY;
  if (!apiKey) throw new Error("DATA_GOV_API_KEY is not set");
  const page = await fetchPage(apiKey, resourceId, offset);
  const records: ApiRecord[] = [];
  let invalid = 0;
  for (const raw of page.records) {
    const r = ApiRecordSchema.safeParse(raw);
    if (r.success) records.push(r.data);
    else invalid++;
  }
  return { offset, total: page.total, records, invalid };
}
