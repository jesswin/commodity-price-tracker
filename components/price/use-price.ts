"use client";

import { useMemo } from "react";
import { useI18n } from "@/components/i18n/i18n-provider";
import { useMoney } from "@/components/currency/use-currency";
import { formatMoney, inrRate } from "@/lib/money";
import { convertPrice, UNITS, type Unit } from "@/lib/units";
import { formatTick } from "@/components/charts/chart-tooltip";
import { useUnit } from "./use-unit";

/**
 * Mandi prices (stored as ₹/quintal) in the chosen unit and currency.
 * `factor` turns a ₹/quintal number into the displayed unit and currency, for chart data.
 */
export function usePriceFormat() {
  const unit = useUnit();
  const money = useMoney();
  const { m } = useI18n();
  return useMemo(() => {
    const cur = money.code("INR");
    const rate = cur !== "INR" && money.fx ? inrRate(money.fx, cur) ?? 1 : 1;
    const sym = money.symbol("INR");
    return {
      unit, cur,
      factor: convertPrice(1, unit) * rate,
      price: (perQuintal: number, u: Unit = unit) => money.inr(convertPrice(perQuintal, u), { decimals: cur === "INR" ? UNITS[u].decimals : undefined }),
      /** An axis tick for a value already multiplied by `factor`. */
      tick: (v: number) => cur === "INR" ? formatTick(v) : formatMoney(v, cur, Math.abs(v) >= 10_000 ? "short" : "unit"),
      label: (u: Unit = unit) => m.units[u].label.replace("₹", sym),
      symbol: sym,
    };
  }, [unit, money, m]);
}
