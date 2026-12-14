"use client";

import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useUnit } from "./use-unit";

/** A ₹ price stored per quintal, shown in the user's chosen unit. */
export function Price({ value, className }: { value: number; className?: string }) {
  const unit = useUnit();
  return <span className={cn("tabular-nums", className)}>{formatPrice(value, unit)}</span>;
}
