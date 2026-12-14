/** Tooltip shell shared by charts: value first (strong), label secondary. Text uses text tokens only. */
export function TooltipBox({ title, rows }: { title: string; rows: { key: string; label: string; value: string; swatch?: "line" | "band" | "bar" }[] }) {
  return (
    <div className="min-w-40 rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="mb-1.5 font-medium text-muted-foreground">{title}</p>
      <div className="space-y-1">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center gap-2">
            {r.swatch === "line" && <span aria-hidden className="h-0.5 w-3 rounded-full bg-chart-1" />}
            {r.swatch === "band" && <span aria-hidden className="h-2.5 w-3 rounded-[2px] bg-chart-1/15" />}
            {r.swatch === "bar" && <span aria-hidden className="h-2.5 w-3 rounded-[2px] bg-chart-1" />}
            <span className="font-semibold tabular-nums text-foreground">{r.value}</span>
            <span className="text-muted-foreground">{r.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
/** Indian compact ticks: ₹950, ₹7.6K, ₹1.5L. */
export const formatTick = (v: number) => `₹${Math.abs(v) < 10_000 ? Math.round(v).toLocaleString("en-IN") : compact.format(v)}`;
