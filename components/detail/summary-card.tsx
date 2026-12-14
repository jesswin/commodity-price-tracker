import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPrice } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import type { Messages } from "@/lib/i18n/messages/en";
import type { Summary } from "@/lib/queries-types";

function Stat({ label, perQuintal, accent, m }: { label: string; perQuintal: number | null; accent?: boolean; m: Messages }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <p className="text-xs font-medium text-muted-foreground uppercase">{label}<span className="normal-case sm:hidden"> {m.summary.perQuintal}</span></p>
      {perQuintal === null ? (
        <p className="text-2xl font-semibold">—</p>
      ) : (
        <>
          <p className={`text-xl font-semibold tracking-tight tabular-nums sm:text-2xl ${accent ? "text-primary" : ""}`}>
            {formatPrice(perQuintal, "quintal")}
            <span className="ml-1 hidden text-xs font-normal text-muted-foreground sm:inline">{m.summary.perQuintal}</span>
          </p>
          <p className="text-sm text-muted-foreground tabular-nums">{formatPrice(perQuintal, "kg")}{m.summary.perKg}</p>
        </>
      )}
    </div>
  );
}

/** Today's min / average / max, in both per-quintal and per-kg (always both, independent of the unit toggle). */
export async function SummaryCard({ title, summary }: { title: string; summary: Summary }) {
  const t = await getI18n();
  const { m } = t;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>
          {summary.date
            ? t.f(m.summary.meta, { date: t.date(summary.date), markets: t.p(m.common.marketsCount, summary.markets), prices: t.p(m.common.pricesCount, summary.rows) })
            : m.common.noDataYet}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-3 gap-3 sm:gap-4">
        <Stat m={m} label={m.common.min} perQuintal={summary.minPrice} />
        <Stat m={m} label={m.common.avgModal} perQuintal={summary.avgModal} accent />
        <Stat m={m} label={m.common.max} perQuintal={summary.maxPrice} />
      </CardContent>
    </Card>
  );
}
