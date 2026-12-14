import { cookies } from "next/headers";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from "./config";
import { serverTranslator } from "./server-translator";

/** For Route Handlers, which have no [lang] segment: read the language cookie directly. */
export async function getRequestI18n() {
  const v = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale: Locale = isLocale(v) ? v : DEFAULT_LOCALE;
  return serverTranslator(locale);
}
