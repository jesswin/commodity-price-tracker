import { formatINR, formatINRShort, formatUSD, formatUSDShort } from "./format";

/** What /api/fx returns: USD → quote rates. */
export type FxTable = {
  latest: Record<string, number>;
  date: Record<string, string>;
  /** Average USD → quote rate by year ("2025") and month ("202503"), where daily history exists. */
  avg: Record<string, Record<string, number>>;
};

/** Currencies published by the ECB; the rest come from ExchangeRate-API. Kept in step with lib/exim/fx.ts. */
export const ECB = new Set(["AUD", "BRL", "CAD", "CHF", "CNY", "CZK", "DKK", "EUR", "GBP", "HKD", "HUF", "IDR", "ILS", "INR",
  "ISK", "JPY", "KRW", "MXN", "MYR", "NOK", "NZD", "PHP", "PLN", "RON", "SEK", "SGD", "THB", "TRY", "USD", "ZAR"]);

/** The rate for a figure from `period` (a year or YYYYMM month): that period's average if we have it, else the latest. */
export function usdRate(fx: FxTable, cur: string, period?: string | number | null): { rate: number; avg: boolean } | null {
  if (cur === "USD") return { rate: 1, avg: false };
  const a = period != null ? fx.avg[cur]?.[String(period)] : undefined;
  if (a) return { rate: a, avg: true };
  const l = fx.latest[cur];
  return l ? { rate: l, avg: false } : null;
}

/** INR → cur at the latest rates (mandi prices are recent). */
export function inrRate(fx: FxTable, cur: string): number | null {
  if (cur === "INR") return 1;
  const inr = fx.latest.INR, c = cur === "USD" ? 1 : fx.latest[cur];
  return inr && c ? c / inr : null;
}

const cache = new Map<string, Intl.NumberFormat>();
function nf(cur: string, opts: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = cur + JSON.stringify(opts);
  let f = cache.get(key);
  if (!f) cache.set(key, (f = new Intl.NumberFormat(cur === "INR" ? "en-IN" : "en-US", { style: "currency", currency: cur, ...opts })));
  return f;
}

export type MoneyStyle = "short" | "full" | "unit";

/** Formats an amount already in `cur`. short: $1.2B / €874M / ₹7,250 Cr. full: whole units. unit: a per-kg style price. */
export function formatMoney(v: number, cur: string, style: MoneyStyle = "short", decimals?: number): string {
  if (style === "short") {
    if (cur === "INR") return formatINRShort(v);
    if (cur === "USD") return formatUSDShort(v);
    return nf(cur, { notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(v);
  }
  if (style === "full") {
    if (cur === "INR") return formatINR(v);
    if (cur === "USD") return formatUSD(v);
    return nf(cur, { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(v);
  }
  const d = decimals ?? (Math.abs(v) < 10 ? 2 : Math.abs(v) < 1000 ? 1 : 0);
  return nf(cur, { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
}

/** "$", "€", "₹", "AED" … */
export function currencySymbol(cur: string): string {
  return nf(cur, { currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value ?? cur;
}
