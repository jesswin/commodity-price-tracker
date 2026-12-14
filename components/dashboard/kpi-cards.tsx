import { CalendarClock, Map, Store, Wheat } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, formatDateTimeIST, formatNumber } from "@/lib/format";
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
  const k = await getKpis();
  const day = k.date ? formatDate(k.date) : "—";
  const updated = k.lastUpdated ? formatDateTimeIST(k.lastUpdated) : null;
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Kpi title="Markets reporting" icon={Store} sub={`on ${day}`}>{formatNumber(k.markets)}</Kpi>
      <Kpi title="Commodities tracked" icon={Wheat} sub={`${formatNumber(k.rows)} prices`}>{formatNumber(k.commodities)}</Kpi>
      <Kpi title="States covered" icon={Map} sub="with prices today">{formatNumber(k.states)}</Kpi>
      <Kpi title="Last updated" icon={CalendarClock}
        sub={k.lastRunStatus === "failed" ? "Latest refresh failed; showing stored data" : "Source: AGMARKNET"}>
        <span className="text-base sm:text-lg">{updated ?? "Never"}</span>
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
