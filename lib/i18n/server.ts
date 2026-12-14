import { lang } from "next/root-params";
import { DEFAULT_LOCALE, isLocale, type Locale } from "./config";
import { serverTranslator } from "./server-translator";

export { serverTranslator, type ServerTranslator } from "./server-translator";

/** The reader's language: the [lang] root segment that proxy.ts rewrites every page request into. */
export async function getLocale(): Promise<Locale> {
  const l = await lang();
  return isLocale(l) ? l : DEFAULT_LOCALE;
}

/** Translator for Server Components, plus helpers that translate commodity and state names in query results. */
export async function getI18n() {
  return serverTranslator(await getLocale());
}
