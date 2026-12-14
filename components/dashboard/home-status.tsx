import { CircleAlert } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { getI18n } from "@/lib/i18n/server";
import { getKpis } from "@/lib/queries";

/** One quiet line instead of a row of stat cards: which day, how many markets, when it was refreshed. */
export async function HomeStatus() {
  const [k, t] = await Promise.all([getKpis(), getI18n()]);
  const { m } = t;
  if (!k.date) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
      <span className="relative flex size-2" aria-hidden>
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-up opacity-60 motion-reduce:hidden" />
        <span className="relative inline-flex size-2 rounded-full bg-up" />
      </span>
      {t.f(m.home.status, {
        date: t.date(k.date),
        markets: t.p(m.common.marketsCount, k.markets),
        time: k.lastUpdated ? t.dateTime(k.lastUpdated) : m.kpi.never,
      })}
      {k.lastRunStatus === "failed" && (
        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
          <CircleAlert className="size-3.5" aria-hidden /> {m.kpi.failed}
        </span>
      )}
    </p>
  );
}

export function HomeStatusSkeleton() {
  return <Skeleton className="h-5 w-72 max-w-full" />;
}
