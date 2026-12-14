import "server-only";
import type { FilterOptions, PriceRow, SearchIndex } from "@/lib/queries-types";
import { intlTag, type Locale } from "./config";
import { MESSAGES } from "./messages";
import { commodityName, stateName } from "./names";
import { createTranslator } from "./translator";

export function serverTranslator(locale: Locale) {
  const t = createTranslator(locale, MESSAGES[locale]);
  const commodity = (name: string) => commodityName(locale, name);
  const state = (name: string) => stateName(locale, name);
  const collator = new Intl.Collator(intlTag(locale));
  const byName = <T extends { name: string }>(a: T, b: T) => collator.compare(a.name, b.name);
  return {
    ...t,
    commodity,
    state,
    row: (r: PriceRow): PriceRow => ({ ...r, commodity: commodity(r.commodity), state: state(r.state) }),
    rows: (rs: PriceRow[]) => rs.map((r) => ({ ...r, commodity: commodity(r.commodity), state: state(r.state) })),
    /** Translated, and re-sorted alphabetically in the reader's language. */
    options: (o: FilterOptions): FilterOptions => ({
      ...o,
      states: o.states.map((s) => ({ ...s, name: state(s.name) })).sort(byName),
      commodities: locale === "en" ? o.commodities : o.commodities.map((c) => ({ ...c, name: commodity(c.name) })).sort(byName),
    }),
    /** Keeps the English name next to the translated one so ⌘K matches either. */
    searchIndex: (s: SearchIndex): SearchIndex => ({
      states: s.states.map((x) => ({ ...x, name: state(x.name), alt: x.name })),
      commodities: s.commodities.map((x) => ({ ...x, name: commodity(x.name), alt: x.name, category: t.category(x.category) })),
      markets: s.markets,
    }),
  };
}
export type ServerTranslator = ReturnType<typeof serverTranslator>;
