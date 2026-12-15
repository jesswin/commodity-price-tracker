"use client";

import { cn } from "@/lib/utils";
import { usePriceFormat } from "./use-price";

/** A ₹ price stored per quintal, shown in the user's chosen unit and currency. */
export function Price({ value, unit, className }: { value: number; unit?: import("@/lib/units").Unit; className?: string }) {
  const p = usePriceFormat();
  return <span className={cn("tabular-nums", className)}>{p.price(value, unit)}</span>;
}
