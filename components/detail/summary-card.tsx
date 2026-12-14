import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatPrice } from "@/lib/format";
import type { Summary } from "@/lib/queries-types";

function Stat({ label, perQuintal, accent }: { label: string; perQuintal: number | null; accent?: boolean }) {
  return (
    <div className="space-y-0.5">
      <p className="text-xs font-medium text-muted-foreground uppercase">{label}</p>
      {perQuintal === null ? (
        <p className="text-2xl font-semibold">—</p>
      ) : (
        <>
          <p className={`text-2xl font-semibold tracking-tight tabular-nums ${accent ? "text-primary" : ""}`}>
            {formatPrice(perQuintal, "quintal")}
            <span className="ml-1 text-xs font-normal text-muted-foreground">/qtl</span>
          </p>
          <p className="text-sm text-muted-foreground tabular-nums">{formatPrice(perQuintal, "kg")}/kg</p>
        </>
      )}
    </div>
  );
}

/** Today's min / average / max, in both per-quintal and per-kg (always both, independent of the unit toggle). */
export function SummaryCard({ title, summary }: { title: string; summary: Summary }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>
          {summary.date ? `${formatDate(summary.date)} · ${summary.markets} market${summary.markets === 1 ? "" : "s"} · ${summary.rows} price${summary.rows === 1 ? "" : "s"}` : "No data yet"}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-3 gap-4">
        <Stat label="Min" perQuintal={summary.minPrice} />
        <Stat label="Avg modal" perQuintal={summary.avgModal} accent />
        <Stat label="Max" perQuintal={summary.maxPrice} />
      </CardContent>
    </Card>
  );
}
