import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { KpiCards, KpiCardsSkeleton } from "@/components/dashboard/kpi-cards";
import { FilterBar } from "@/components/dashboard/filter-bar";
import { Movers } from "@/components/dashboard/movers";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { PriceTable } from "@/components/tables/price-table";
import { PriceTableSkeleton } from "@/components/tables/price-table-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { getAvailableDates, getFilterOptions, getLatestDate, getPrices } from "@/lib/queries";
import { parsePriceQuery } from "@/lib/search-params";
import { getI18n } from "@/lib/i18n/server";

async function Dashboard({ searchParams }: { searchParams: PageProps<"/[lang]">["searchParams"] }) {
  const query = parsePriceQuery(await searchParams);
  const [options, dates, latestDate, prices, t] = await Promise.all([
    getFilterOptions(),
    getAvailableDates(),
    getLatestDate(),
    getPrices(query),
    getI18n(),
  ]);
  const { date, state, district, market, commodity, category } = query;
  const filters = { date, state, district, market, commodity, category };
  return (
    <>
      <FilterBar options={t.options(options)} query={query} dates={dates} latestDate={latestDate} />
      <Suspense fallback={<div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>}>
        <Movers filters={filters} />
      </Suspense>
      <Suspense fallback={<div className="grid gap-4 xl:grid-cols-2"><Skeleton className="h-96" /><Skeleton className="h-96" /></div>}>
        <DashboardCharts filters={filters} />
      </Suspense>
      <section aria-labelledby="prices-heading" className="space-y-3">
        <h2 id="prices-heading" className="text-lg font-semibold tracking-tight">{t.m.home.prices}</h2>
        <PriceTable rows={t.rows(prices.rows)} total={prices.total} query={query} hide={query.state ? ["state"] : []} />
      </section>
    </>
  );
}

export default async function Home(props: PageProps<"/[lang]">) {
  const { m } = await getI18n();
  return (
    <div className="space-y-6">
      <PageHeader
        title={m.home.title}
        description={m.home.description}
      />
      <Suspense fallback={<KpiCardsSkeleton />}>
        <KpiCards />
      </Suspense>
      <Suspense
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-9 w-full" />
            <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>
            <PriceTableSkeleton />
          </div>
        }
      >
        <Dashboard searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
