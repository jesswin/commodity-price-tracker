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

async function Dashboard({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const query = parsePriceQuery(await searchParams);
  const [options, dates, latestDate, prices] = await Promise.all([
    getFilterOptions(),
    getAvailableDates(),
    getLatestDate(),
    getPrices(query),
  ]);
  const { date, state, district, market, commodity, category } = query;
  const filters = { date, state, district, market, commodity, category };
  return (
    <>
      <FilterBar options={options} query={query} dates={dates} latestDate={latestDate} />
      <Suspense fallback={<div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>}>
        <Movers filters={filters} />
      </Suspense>
      <Suspense fallback={<div className="grid gap-4 xl:grid-cols-2"><Skeleton className="h-96" /><Skeleton className="h-96" /></div>}>
        <DashboardCharts filters={filters} />
      </Suspense>
      <section aria-labelledby="prices-heading" className="space-y-3">
        <h2 id="prices-heading" className="text-lg font-semibold tracking-tight">Prices</h2>
        <PriceTable rows={prices.rows} total={prices.total} query={query} hide={query.state ? ["state"] : []} />
      </section>
    </>
  );
}

export default function Home(props: PageProps<"/">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Mandi prices today"
        description="Daily wholesale prices from APMC markets across India, in ₹ per quintal unless you switch units."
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
