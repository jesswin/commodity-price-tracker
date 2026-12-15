import { sql } from "drizzle-orm";
import type { Db } from "@/lib/db-client";
import { tradeFlows } from "@/db/schema";
import { chunk, startRun } from "./queue";
import { parseTradestat } from "./tradestat";

export const TRADESTAT_SOURCE = "tradestat";

/** DGCI&S abbreviations that don't match a standard country name. */
const ALIASES: Record<string, string> = {
  "u s a": "USA", "usa": "USA", "u arab emts": "ARE", "uae": "ARE", "u k": "GBR", "uk": "GBR", "china p rp": "CHN",
  "korea rp": "KOR", "korea dp rp": "PRK", "vietnam soc rep": "VNM", "saudi arab": "SAU", "netherland": "NLD",
  "bangladesh pr": "BGD", "russia": "RUS", "iran": "IRN", "taiwan": "TWN", "hong kong": "HKG", "egypt a rp": "EGY",
  "syria": "SYR", "tanzania rep": "TZA", "congo d rep": "COD", "congo p rep": "COG", "dominic rep": "DOM", "lao pd rp": "LAO",
};

const key = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();

/** Builds a name → ISO3 lookup from our countries table plus English display names. */
async function countryLookup(db: Db) {
  const rows = await db.execute<{ iso3: string; iso2: string | null; name: string }>(sql`select iso3, iso2, name from countries where not is_group`);
  const dn = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
  const map = new Map<string, string>(Object.entries(ALIASES));
  for (const r of rows) {
    map.set(key(r.name), r.iso3);
    if (r.iso2) { try { const n = dn.of(r.iso2); if (n) map.set(key(n), r.iso3); } catch { /* not a region code */ } }
  }
  return (name: string) => map.get(key(name)) ?? null;
}

export type TradestatImportResult = {
  ok: boolean; rows: number; skipped: number; unmatchedCountries: string[]; samples: { line: number; reason: string }[]; error?: string;
};

/** Parses an uploaded Tradestat CSV and upserts India's exports (monthly) into trade_flows. */
export async function importTradestat(db: Db, text: string): Promise<TradestatImportResult> {
  const run = await startRun(db, TRADESTAT_SOURCE);
  const parsed = parseTradestat(text);
  if (parsed.error) {
    await run.finish("failed", { rowsUpserted: 0, calls: 0, error: parsed.error });
    return { ok: false, rows: 0, skipped: 0, unmatchedCountries: [], samples: [], error: parsed.error };
  }
  const lookup = await countryLookup(db);
  const unmatched = new Set<string>();
  const byKey = new Map<string, typeof tradeFlows.$inferInsert>();
  for (const r of parsed.rows) {
    const iso3 = lookup(r.country);
    if (!iso3) { unmatched.add(r.country); continue; }
    const k = `${iso3}|${r.hsCode}|${r.period}`;
    const prev = byKey.get(k);
    // Same code, country and month twice in a file (e.g. split by port): add them up.
    byKey.set(k, prev ? {
      ...prev, valueUsd: prev.valueUsd + r.valueUsd,
      netWeightKg: prev.netWeightKg != null && r.netWeightKg != null ? prev.netWeightKg + r.netWeightKg : null,
      qty: prev.qty != null && r.qty != null && prev.qtyUnit === r.qtyUnit ? prev.qty + r.qty : null,
    } : {
      reporterIso3: "IND", partnerIso3: iso3, hsCode: r.hsCode, flow: "export", freq: "M", period: r.period,
      valueUsd: r.valueUsd, qty: r.qty, qtyUnit: r.qtyUnit, netWeightKg: r.netWeightKg, source: TRADESTAT_SOURCE,
    });
  }
  const values = [...byKey.values()];
  try {
    for (const part of chunk(values, 1000)) {
      await db.insert(tradeFlows).values(part).onConflictDoUpdate({
        target: [tradeFlows.reporterIso3, tradeFlows.partnerIso3, tradeFlows.hsCode, tradeFlows.flow, tradeFlows.freq, tradeFlows.period, tradeFlows.source],
        set: { valueUsd: sql`excluded.value_usd`, qty: sql`excluded.qty`, qtyUnit: sql`excluded.qty_unit`, netWeightKg: sql`excluded.net_weight_kg`, fetchedAt: sql`now()` },
      });
    }
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    await run.finish("failed", { rowsUpserted: 0, calls: 0, error });
    return { ok: false, rows: 0, skipped: parsed.skipped.length, unmatchedCountries: [...unmatched], samples: parsed.skipped.slice(0, 10), error };
  }
  const skippedCount = parsed.skipped.length + [...parsed.rows].filter((r) => unmatched.has(r.country)).length;
  await run.finish(skippedCount ? "partial" : "success", {
    rowsUpserted: values.length, calls: 0,
    error: unmatched.size ? `Unmatched countries: ${[...unmatched].slice(0, 20).join(", ")}` : undefined,
  });
  return { ok: true, rows: values.length, skipped: skippedCount, unmatchedCountries: [...unmatched], samples: parsed.skipped.slice(0, 10) };
}
