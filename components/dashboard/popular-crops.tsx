import Link from "next/link";
import { Price } from "@/components/price/price";
import { ProduceImage } from "@/components/price/produce-image";
import { Skeleton } from "@/components/ui/skeleton";
import { getI18n } from "@/lib/i18n/server";
import { getCommodityGroups } from "@/lib/queries";
import type { PriceFilters } from "@/lib/queries-types";

/** The crops most markets reported today, as big picture cards: the quickest way in for most people. */
export async function PopularCrops({ filters, limit = 12 }: { filters: PriceFilters; limit?: number }) {
  const [groups, t] = await Promise.all([
    getCommodityGroups({ date: filters.date, state: filters.state, category: filters.category }),
    getI18n(),
  ]);
  const { m } = t;
  const top = [...groups].sort((a, b) => b.markets - a.markets || a.name.localeCompare(b.name)).slice(0, limit);
  if (!top.length) return null;
  return (
    <section aria-labelledby="popular-heading" className="space-y-3">
      <div>
        <h2 id="popular-heading" className="text-lg font-semibold tracking-tight">{m.home.popular}</h2>
        <p className="text-sm text-muted-foreground">{m.home.popularHint}</p>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
        {top.map((g) => (
          <li key={g.slug}>
            <Link
              href={filters.state ? `/prices/${filters.state}/${g.slug}` : `/commodity/${g.slug}`}
              className="flex h-full items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary/40 hover:bg-muted/40"
            >
              <ProduceImage slug={g.slug} category={g.category} size={48} className="size-11 sm:size-12" />
              <div className="min-w-0">
                <p className="truncate font-medium">{t.commodity(g.name)}</p>
                <Price value={g.avgModal} className="block text-sm font-semibold" />
                <p className="truncate text-xs text-muted-foreground">{t.p(m.common.marketsCount, g.markets)}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PopularCropsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
      {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[74px] rounded-xl" />)}
    </div>
  );
}
