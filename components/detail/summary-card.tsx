import { Price } from "@/components/price/price";
import { getI18n } from "@/lib/i18n/server";
import type { Messages } from "@/lib/i18n/messages/en";
import type { Summary } from "@/lib/queries-types";
import { cn } from "@/lib/utils";

function Stat({ label, perQuintal, className, m }: { label: string; perQuintal: number | null; className: string; m: Messages }) {
  return (
    <div className={cn("min-w-0 rounded-2xl px-3 py-3 sm:px-4 sm:py-4", className)}>
      <p className="text-[11px] font-medium tracking-wider uppercase opacity-70">{label}</p>
      {perQuintal === null ? (
        <p className="font-display text-2xl font-bold">—</p>
      ) : (
        <>
          <p className="mt-0.5 truncate font-display text-xl leading-tight font-bold tabular-nums sm:text-3xl">
            <Price value={perQuintal} unit="quintal" />
            <span className="ml-1 hidden font-sans text-xs font-semibold opacity-70 sm:inline">{m.summary.perQuintal}</span>
          </p>
          <p className="truncate text-xs font-semibold tabular-nums opacity-75 sm:text-sm"><Price value={perQuintal} unit="kg" />{m.summary.perKg}</p>
        </>
      )}
    </div>
  );
}

/** Today's low / average / high, in both per-quintal and per-kg (always both, independent of the unit toggle). */
export async function SummaryCard({ title, summary }: { title: string; summary: Summary }) {
  const t = await getI18n();
  const { m } = t;
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5">
      <div>
        <h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>
        <p className="text-sm text-muted-foreground">
          {summary.date
            ? t.f(m.summary.meta, { date: t.date(summary.date), markets: t.p(m.common.marketsCount, summary.markets), prices: t.p(m.common.pricesCount, summary.rows) })
            : m.common.noDataYet}
          <span className="sm:hidden"> · {m.summary.perQuintal}</span>
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Stat m={m} label={m.common.min} perQuintal={summary.minPrice} className="bg-muted" />
        <Stat m={m} label={m.common.avgModal} perQuintal={summary.avgModal} className="bg-primary text-primary-foreground" />
        <Stat m={m} label={m.common.max} perQuintal={summary.maxPrice} className="bg-muted" />
      </div>
    </section>
  );
}
