import { intlTag, type Locale } from "@/lib/i18n/config";

const cache = new Map<Locale, Intl.DisplayNames>();

/** Country name in the reader's language (from ISO2), falling back to Comtrade's English name. */
export function countryName(locale: Locale, iso2: string | null, fallback: string): string {
  if (!iso2 || iso2.length !== 2) return fallback;
  let dn = cache.get(locale);
  if (!dn) cache.set(locale, (dn = new Intl.DisplayNames([intlTag(locale)], { type: "region", fallback: "none" })));
  try {
    return dn.of(iso2.toUpperCase()) ?? fallback;
  } catch {
    return fallback;
  }
}
