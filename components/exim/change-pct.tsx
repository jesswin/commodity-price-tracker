import { cn } from "@/lib/utils";

/** Year-on-year change, "+12%" in the up colour or "−8%" in the down colour; "–" when there's no base. */
export function ChangePct({ now, prev, className }: { now: number; prev: number | null; className?: string }) {
  if (!prev || prev <= 0) return <span className={cn("text-muted-foreground", className)}>–</span>;
  const pct = ((now - prev) / prev) * 100;
  const text = `${pct >= 0 ? "+" : "−"}${Math.abs(pct) >= 10 ? Math.abs(pct).toFixed(0) : Math.abs(pct).toFixed(1)}%`;
  return <span className={cn("tabular-nums", pct >= 0 ? "text-up" : "text-down", className)}>{text}</span>;
}
