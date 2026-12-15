import { sql } from "drizzle-orm";
import isoCountries from "i18n-iso-countries";
import type { Db } from "@/lib/db-client";
import { countries, hsCodes } from "@/db/schema";
import { fetchReference } from "./comtrade";
import { HS_SEED } from "./hs-seed";

type HsRef = { id: string; text: string; parent: string; isLeaf?: number; aggrLevel?: number };
export type PartnerRef = {
  PartnerCode: number; PartnerDesc: string; PartnerCodeIsoAlpha2?: string; PartnerCodeIsoAlpha3?: string;
  entryExpiredDate?: string | null; isGroup: boolean;
};
type ReporterRef = { reporterCode: number; entryExpiredDate?: string | null };

export const WORLD_ISO3 = "WLD";
export const INDIA_ISO3 = "IND";

/** "1202 - Ground-nuts; not roasted…" → "Ground-nuts; not roasted…" */
const hsText = (t: string) => t.replace(/^\s*\d+\s*-\s*/, "").replace(/^[-\s]+/, "").trim();

/** Rows that aren't countries: regions "nes", bunkers, free zones, World. Never ranked as markets. */
const NON_MARKET = /\bnes\b|bunkers|free zones|special categories|^world$/i;

export type CountryRow = typeof countries.$inferInsert;

/**
 * One row per ISO3. Comtrade sometimes has two live codes for one country (France 251 and
 * "Metropolitan France" 250, USA 842 and 840…); the one Comtrade uses as a reporter wins.
 * Returns the rows plus a code → ISO3 map that also covers the non-canonical codes.
 */
export function buildCountries(partners: PartnerRef[], reporterCodes: Set<number>) {
  const live = partners.filter((p) => !p.entryExpiredDate);
  const byIso = new Map<string, CountryRow>();
  const codeToIso3 = new Map<number, string>();
  for (const p of live) {
    const iso3 = p.PartnerCode === 0 ? WORLD_ISO3 : p.PartnerCodeIsoAlpha3?.trim();
    if (!iso3) continue;
    codeToIso3.set(p.PartnerCode, iso3);
    const row: CountryRow = {
      iso3, iso2: p.PartnerCodeIsoAlpha2?.trim() || null, name: p.PartnerDesc.trim(), region: null,
      isoNumeric: isoCountries.alpha3ToNumeric(iso3) ?? null,
      comtradeCode: p.PartnerCode, isGroup: p.isGroup || NON_MARKET.test(p.PartnerDesc.trim()),
    };
    const prev = byIso.get(iso3);
    if (!prev || (reporterCodes.has(p.PartnerCode) && !reporterCodes.has(prev.comtradeCode))) byIso.set(iso3, row);
  }
  return { rows: [...byIso.values()], codeToIso3 };
}

export function buildHsRows(ref: HsRef[]) {
  const byCode = new Map(ref.map((r) => [r.id, r]));
  const rows: (typeof hsCodes.$inferInsert)[] = [];
  const missing: string[] = [];
  for (const s of HS_SEED) {
    const r = byCode.get(s.code);
    if (!r) { missing.push(s.code); continue; }
    const mandi = s.mandi?.[0] ?? null;
    rows.push({
      code: s.code, level: 4, parentCode: s.code.slice(0, 2), description: hsText(r.text), name: s.name,
      keywords: s.keywords, agmarknetCommodity: mandi, tracked: true,
    });
    for (const c of ref) {
      if (c.parent !== s.code || c.id.length !== 6) continue;
      rows.push({ code: c.id, level: 6, parentCode: s.code, description: hsText(c.text), name: null, keywords: [], agmarknetCommodity: mandi, tracked: true });
    }
  }
  return { rows, missing };
}

/** Loads HS codes and countries from Comtrade's reference files. Safe to re-run (upserts). */
export async function seedExim(db: Db) {
  const [hsRef, partners, reporters] = await Promise.all([
    fetchReference<HsRef>("HS"), fetchReference<PartnerRef>("partnerAreas"), fetchReference<ReporterRef>("Reporters"),
  ]);
  const reporterCodes = new Set(reporters.filter((r) => !r.entryExpiredDate).map((r) => r.reporterCode));
  const { rows: countryRows } = buildCountries(partners, reporterCodes);
  const { rows: hsRows, missing } = buildHsRows(hsRef);

  await db.transaction(async (tx) => {
    for (let i = 0; i < countryRows.length; i += 500) {
      await tx.insert(countries).values(countryRows.slice(i, i + 500)).onConflictDoUpdate({
        target: countries.iso3,
        set: { iso2: sql`excluded.iso2`, name: sql`excluded.name`, comtradeCode: sql`excluded.comtrade_code`, isGroup: sql`excluded.is_group`, isoNumeric: sql`excluded.iso_numeric` },
      });
    }
    for (let i = 0; i < hsRows.length; i += 500) {
      await tx.insert(hsCodes).values(hsRows.slice(i, i + 500)).onConflictDoUpdate({
        target: hsCodes.code,
        set: {
          level: sql`excluded.level`, parentCode: sql`excluded.parent_code`, description: sql`excluded.description`,
          name: sql`excluded.name`, keywords: sql`excluded.keywords`, agmarknetCommodity: sql`excluded.agmarknet_commodity`,
          tracked: sql`excluded.tracked`,
        },
      });
    }
  });
  return { countries: countryRows.length, hsCodes: hsRows.length, missing };
}

/** Comtrade code → ISO3 for every live code, from the reference file (cached per process). */
let codeMapPromise: Promise<Map<number, string>> | null = null;
export function comtradeCodeMap(): Promise<Map<number, string>> {
  codeMapPromise ??= Promise.all([fetchReference<PartnerRef>("partnerAreas"), fetchReference<ReporterRef>("Reporters")])
    .then(([p, r]) => buildCountries(p, new Set(r.map((x) => x.reporterCode))).codeToIso3)
    .catch((e) => { codeMapPromise = null; throw e; });
  return codeMapPromise;
}
