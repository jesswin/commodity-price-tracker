import { formatDate, formatDateTimeIST, formatShortDate } from "@/lib/format";
import type { Locale } from "./config";
import { fmt, plural, type Plural, type Vars } from "./fmt";
import type { Messages } from "./messages/en";

/** Works on server and client. Data names (commodities, states) are translated on the server; see server.ts. */
export function createTranslator(locale: Locale, m: Messages) {
  return {
    locale,
    m,
    /** Fill {placeholders}. */
    f: fmt,
    /** Plural form for a count, e.g. t.p(t.m.common.marketsCount, 3) -> "3 markets". */
    p: (forms: Plural, count: number, vars?: Vars) => plural(locale, forms, count, vars),
    date: (iso: string) => formatDate(iso, locale),
    shortDate: (ms: number) => formatShortDate(ms, locale),
    dateTime: (d: Date | string) => formatDateTimeIST(d, locale),
    category: (c: string) => m.categories[c as keyof Messages["categories"]] ?? c,
  };
}
export type Translator = ReturnType<typeof createTranslator>;
