import { formatNumber } from "@/lib/format";
import { intlTag, type Locale } from "./config";

export type Vars = Record<string, string | number>;
export type Plural = { one: string; other: string };

/** Fills {name} placeholders. */
export function fmt(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

const rules = new Map<Locale, Intl.PluralRules>();
/** Picks the plural form for `count` and fills {count} (Indian digit grouping) plus any other vars. */
export function plural(locale: Locale, p: Plural, count: number, vars?: Vars): string {
  let r = rules.get(locale);
  if (!r) rules.set(locale, (r = new Intl.PluralRules(intlTag(locale))));
  return fmt(r.select(count) === "one" ? p.one : p.other, { count: formatNumber(count), ...vars });
}
