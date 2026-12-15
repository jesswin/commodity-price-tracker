"use client";

import type { MoneyStyle } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useMoney } from "./use-currency";

/**
 * A money figure that follows the currency switch. Give `usd` (trade figures, with the `period` they are from,
 * so they convert at that year's or month's average rate) or `inr` (mandi prices, latest rate).
 * The full amount goes in the tooltip.
 */
export function Money({ usd, inr, period, style = "short", decimals, suffix, className }: {
  usd?: number; inr?: number; period?: string | number | null; style?: MoneyStyle; decimals?: number; suffix?: string; className?: string;
}) {
  const money = useMoney();
  if (usd !== undefined) {
    return (
      <span className={cn("tabular-nums", className)} title={style === "short" ? money.usd(usd, { period, style: "full" }) : undefined}>
        {money.usd(usd, { period, style, decimals })}{suffix}
      </span>
    );
  }
  return <span className={cn("tabular-nums", className)}>{money.inr(inr ?? 0, { style, decimals })}{suffix}</span>;
}

/** "USD", or the chosen currency's code when converting. */
export function CurrencyCode({ native = "USD" }: { native?: "USD" | "INR" }) {
  return <>{useMoney().code(native)}</>;
}

/** A translated label that names USD ("India's exports (USD)"), with the chosen currency's code swapped in. */
export function CurText({ text }: { text: string }) {
  const code = useMoney().code("USD");
  return <>{code === "USD" ? text : text.replaceAll("USD", code)}</>;
}
