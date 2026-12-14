import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { formatPct } from "@/lib/format";
import { cn } from "@/lib/utils";

/** % change vs previous reported day. Green/red are reserved for this. */
export function Change({ pct, className }: { pct: number | null; className?: string }) {
  if (pct === null || !Number.isFinite(pct)) {
    return <span className={cn("text-muted-foreground", className)} title="No previous price to compare">—</span>;
  }
  const flat = Math.abs(pct) < 0.05;
  const Icon = flat ? Minus : pct > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 font-medium tabular-nums",
        flat ? "text-muted-foreground" : pct > 0 ? "text-up" : "text-down",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span className="sr-only">{flat ? "unchanged" : pct > 0 ? "up" : "down"}</span>
      {flat ? "0%" : formatPct(pct)}
    </span>
  );
}
