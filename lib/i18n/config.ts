export const LOCALES = ["en", "hi", "mr", "gu", "ta", "te"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/** Cookie holding the reader's language. URLs never change with the language. */
export const LOCALE_COOKIE = "lang";

/** Each language's name, written in that language (what the switcher shows). */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  hi: "हिन्दी",
  mr: "मराठी",
  gu: "ગુજરાતી",
  ta: "தமிழ்",
  te: "తెలుగు",
};

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);

/** BCP 47 tag for Intl, Indian region. Digits stay Latin (Marathi would otherwise default to Devanagari digits). */
export const intlTag = (l: Locale) => (l === "en" ? "en-IN" : `${l}-IN-u-nu-latn`);

/** OpenGraph locale, e.g. hi_IN. */
export const ogLocale = (l: Locale) => `${l}_IN`;
