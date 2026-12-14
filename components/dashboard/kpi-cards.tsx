import { CalendarClock, Map, Store, Wheat } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { getKpis } from "@/lib/queries";

function Kpi({ title, icon: Icon, children, sub }: { title: string; icon: typeof Map; children: React.ReactNode; sub?: string }) {
  return (
    <Card size="sm">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="size-4 text-muted-foreground" aria-hidden />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold tracking-tight tabular-nums">{children}</div>
        {sub && <p className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

export async function KpiCards() {
  const [k, t] = await Promise.all([getKpis(), getI18n()]);
  const { m } = t;
  const day = k.date ? t.date(k.date) : "—";
  const updated = k.lastUpdated ? t.dateTime(k.lastUpdated) : null;
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Kpi title={m.kpi.markets} icon={Store} sub={t.f(m.kpi.onDay, { date: day })}>{formatNumber(k.markets)}</Kpi>
      <Kpi title={m.kpi.commodities} icon={Wheat} sub={t.p(m.common.pricesCount, k.rows)}>{formatNumber(k.commodities)}</Kpi>
      <Kpi title={m.kpi.states} icon={Map} sub={m.kpi.withPrices}>{formatNumber(k.states)}</Kpi>
      <Kpi title={m.kpi.updated} icon={CalendarClock}
        sub={k.lastRunStatus === "failed" ? m.kpi.failed : m.kpi.source}>
        <span className="text-base sm:text-lg">{updated ?? m.kpi.never}</span>
      </Kpi>
    </div>
  );
}

export function KpiCardsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <Card key={i} size="sm">
          <CardHeader><Skeleton className="h-4 w-28" /></CardHeader>
          <CardContent className="space-y-2"><Skeleton className="h-7 w-16" /><Skeleton className="h-3 w-24" /></CardContent>
        </Card>
      ))}
    </div>
  );
}
