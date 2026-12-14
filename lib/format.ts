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

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** "2026-12-14" -> "14 Dec 2026". Date-only strings are treated as calendar dates (UTC). */
export function formatDate(isoDate: string): string {
  return dateFmt.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}

const dateTimeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata",
});
export function formatDateTimeIST(d: Date | string): string {
  return `${dateTimeFmt.format(new Date(d)).replace(" am", " AM").replace(" pm", " PM")} IST`;
}
