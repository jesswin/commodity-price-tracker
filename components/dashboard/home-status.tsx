import { CircleAlert } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { getI18n } from "@/lib/i18n/server";
import { getKpis } from "@/lib/queries";

/** A small "live" pill: which day, how many markets, when it was refreshed. */
export async function HomeStatus() {
  const [k, t] = await Promise.all([getKpis(), getI18n()]);
  const { m } = t;
  if (!k.date) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <p className="inline-flex items-center gap-2 rounded-full bg-card/80 px-3 py-1.5 text-xs font-semibold shadow-sm backdrop-blur">
        <span className="relative flex size-2" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-up opacity-60 motion-reduce:hidden" />
          <span className="relative inline-flex size-2 rounded-full bg-up" />
        </span>
        {t.f(m.home.status, {
          date: t.date(k.date),
          markets: t.p(m.common.marketsCount, k.markets),
          time: k.lastUpdated ? t.dateTime(k.lastUpdated) : m.kpi.never,
        })}
      </p>
      {k.lastRunStatus === "failed" && (
        <p className="inline-flex items-center gap-1 rounded-full bg-card/80 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
          <CircleAlert className="size-3.5" aria-hidden /> {m.kpi.failed}
        </p>
      )}
    </div>
  );
}

export function HomeStatusSkeleton() {
  return <Skeleton className="h-7 w-72 max-w-full rounded-full" />;
}
