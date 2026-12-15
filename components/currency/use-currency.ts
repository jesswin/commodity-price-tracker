"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { currencySymbol, formatMoney, inrRate, usdRate, type FxTable, type MoneyStyle } from "@/lib/money";

/**
 * The display currency, kept in localStorage ("" = original: ₹ for mandi prices, US$ for trade).
 * Rates load from /api/fx only once someone picks a currency, so the default page costs nothing extra.
 * Server render and the first paint always show the original currency; the switch happens after hydration.
 */
const KEY = "mandi:cur";
const listeners = new Set<() => void>();
let fx: FxTable | null = null;
let loading: Promise<void> | null = null;

const notify = () => listeners.forEach((l) => l());

function readCur(): string {
  const v = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
  return v && /^[A-Z]{3}$/.test(v) ? v : "";
}

export function loadFx(): Promise<void> {
  if (fx) return Promise.resolve();
  loading ??= fetch("/api/fx")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((j: FxTable) => { fx = j; notify(); })
    .catch(() => { loading = null; });
  return loading;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function setCurrency(cur: string) {
  if (cur) window.localStorage.setItem(KEY, cur);
  else window.localStorage.removeItem(KEY);
  notify();
  if (cur) void loadFx();
}

export type Money = {
  /** The chosen currency ("" = original). */
  cur: string;
  fx: FxTable | null;
  /** A US$ figure from `period` (year or YYYYMM), in the chosen currency. */
  usd: (v: number, opts?: { period?: string | number | null; style?: MoneyStyle; decimals?: number }) => string;
  /** A ₹ figure, in the chosen currency at the latest rate. */
  inr: (v: number, opts?: { style?: MoneyStyle; decimals?: number }) => string;
  /** A US$ number converted (for chart data); `fmt` formats such a number in the chosen currency. */
  usdValue: (v: number, period?: string | number | null) => number;
  fmt: (v: number, style?: MoneyStyle) => string;
  /** The code shown for a figure natively in `native` ("USD" → "EUR" when converting). */
  code: (native: "USD" | "INR") => string;
  symbol: (native: "USD" | "INR") => string;
};

export function makeMoney(cur: string, table: FxTable | null): Money {
  const active = (native: string) => (cur && table && cur !== native && (cur === "USD" || cur === "INR" || table.latest[cur]) ? cur : "");
  return {
    cur, fx: table,
    usd: (v, o = {}) => {
      const c = active("USD");
      const r = c ? usdRate(table!, c, o.period) : null;
      return r ? formatMoney(v * r.rate, c, o.style, o.decimals) : formatMoney(v, "USD", o.style, o.decimals);
    },
    inr: (v, o = {}) => {
      const c = active("INR");
      const r = c ? inrRate(table!, c) : null;
      return formatMoney(r ? v * r : v, r ? c : "INR", o.style ?? "unit", o.decimals);
    },
    usdValue: (v, period) => {
      const c = active("USD");
      const r = c ? usdRate(table!, c, period) : null;
      return r ? v * r.rate : v;
    },
    fmt: (v, style = "short") => formatMoney(v, active("USD") || "USD", style),
    code: (native) => active(native) || native,
    symbol: (native) => currencySymbol(active(native) || native),
  };
}

export function useMoney(): Money {
  const key = useSyncExternalStore(subscribe, () => `${readCur()}|${fx ? 1 : 0}`, () => "|0");
  const cur = key.split("|")[0];
  useEffect(() => { if (cur) void loadFx(); }, [cur]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => makeMoney(cur, fx), [key]);
}
