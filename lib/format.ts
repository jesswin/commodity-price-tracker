import { convertPrice, UNITS, type Unit } from "./units";

const inrCache = new Map<number, Intl.NumberFormat>();
function inr(decimals: number) {
  let f = inrCache.get(decimals);
  if (!f) {
    f = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    inrCache.set(decimals, f);
  }
  return f;
}

/** ₹1,00,000 style (Indian digit grouping). */
export function formatINR(value: number, decimals = 0): string {
  return inr(decimals).format(value);
}

export function formatPrice(perQuintal: number, unit: Unit = "quintal"): string {
  return formatINR(convertPrice(perQuintal, unit), UNITS[unit].decimals);
}

const nf = new Intl.NumberFormat("en-IN");
export const formatNumber = (n: number) => nf.format(n);

export function formatPct(pct: number): string {
  const abs = Math.abs(pct);
  return `${pct > 0 ? "+" : pct < 0 ? "−" : ""}${abs.toFixed(abs < 10 ? 1 : 0)}%`;
}

type Lang = "en" | "hi" | "mr" | "gu" | "ta" | "te";
// en keeps the "14 Dec 2026" style; Indian languages use their own month names with Latin digits.
const tag = (l: Lang) => (l === "en" ? "en-GB" : `${l}-IN-u-nu-latn`);
const fmtCache = new Map<string, Intl.DateTimeFormat>();
function dtf(kind: "date" | "short" | "datetime", l: Lang): Intl.DateTimeFormat {
  const key = `${kind}:${l}`;
  let f = fmtCache.get(key);
  if (!f) {
    const opts: Intl.DateTimeFormatOptions =
      kind === "date" ? { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }
      : kind === "short" ? { day: "numeric", month: "short", timeZone: "UTC" }
      : { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" };
    fmtCache.set(key, (f = new Intl.DateTimeFormat(tag(l), opts)));
  }
  return f;
}

/** "2026-12-14" -> "14 Dec 2026". Date-only strings are treated as calendar dates (UTC). */
export function formatDate(isoDate: string, lang: Lang = "en"): string {
  return dtf("date", lang).format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}

/** Day and month only, for chart axes. Takes epoch ms. */
export function formatShortDate(ms: number, lang: Lang = "en"): string {
  return dtf("short", lang).format(ms);
}

export function formatDateTimeIST(d: Date | string, lang: Lang = "en"): string {
  const s = dtf("datetime", lang).format(new Date(d));
  return `${lang === "en" ? s.replace(" am", " AM").replace(" pm", " PM") : s} IST`;
}
