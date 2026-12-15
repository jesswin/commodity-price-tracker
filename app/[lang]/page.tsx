import { Suspense } from "react";
import { FilterBar } from "@/components/dashboard/filter-bar";
import { Movers } from "@/components/dashboard/movers";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { CropGrid } from "@/components/price/crop-grid";
import { HomeHero } from "@/components/dashboard/home-hero";
import { ExportSnapshot } from "@/components/exim/export-snapshot";
import { CATEGORIES } from "@/lib/categories";
import { GroupTable } from "@/components/detail/group-table";
import { PriceTable } from "@/components/tables/price-table";
import { PriceTableSkeleton } from "@/components/tables/price-table-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { getAvailableDates, getCommodityGroups, getFilterOptions, getLatestDate, getPrices, getStateGroups } from "@/lib/queries";
import type { PriceFilters, PriceQuery } from "@/lib/queries-types";
import { parsePriceQuery } from "@/lib/search-params";
import { getI18n } from "@/lib/i18n/server";

async function Dashboard({ searchParams }: { searchParams: PageProps<"/[lang]">["searchParams"] }) {
  const query = parsePriceQuery(await searchParams);
  const { date, state, district, market, commodity, category } = query;
  const filters = { date, state, district, market, commodity, category };
  const [options, dates, latestDate, t] = await Promise.all([getFilterOptions(), getAvailableDates(), getLatestDate(), getI18n()]);
  const { m } = t;
  const stateName = state ? t.state(options.states.find((s) => s.slug === state)?.name ?? state) : undefined;
  return (
    <>
      <FilterBar options={t.options(options)} query={query} dates={dates} latestDate={latestDate} />
      {commodity && state && (
        <Suspense fallback={<Skeleton className="h-80" />}>
          <DashboardCharts filters={filters} />
        </Suspense>
      )}
      <Suspense fallback={<PriceTableSkeleton />}>
        {commodity
          ? <CommodityBreakdown query={query} />
          : (
            <section aria-labelledby="crops-heading" className="space-y-3">
              <div>
                <h2 id="crops-heading" className="font-display text-xl font-semibold tracking-tight">{m.home.crops}</h2>
                <p className="text-sm text-muted-foreground">
                  {stateName ? t.f(m.home.cropsHintState, { state: stateName }) : m.home.cropsHint}
                </p>
              </div>
              <Crops filters={filters} />
            </section>
          )}
      </Suspense>
      <Suspense fallback={null}>
        <Movers filters={filters} />
      </Suspense>
      {!state && !commodity && !market && (
        <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
          <ExportSnapshot />
        </Suspense>
      )}
    </>
  );
}

/** Every crop once, with its average price across the markets in scope. */
async function Crops({ filters }: { filters: PriceFilters }) {
  const [groups, t] = await Promise.all([getCommodityGroups(filters), getI18n()]);
  const { state, district, market } = filters;
  const base = state && district && market ? `/market/${state}/${district}/${market}` : state ? `/prices/${state}` : "/commodity";
  const categories = CATEGORIES.filter((c) => groups.some((g) => g.category === c)).map((c) => ({ slug: c, name: t.category(c) }));
  return (
    <CropGrid base={base} categories={categories} rows={groups.map((g) => {
      const name = t.commodity(g.name);
      return { slug: g.slug, name, alt: name !== g.name ? g.name : undefined, category: g.category, markets: g.markets, avg: g.avgModal };
    })} />
  );
}

/** A crop is picked: state by state across India, or market by market inside a state. */
async function CommodityBreakdown({ query }: { query: PriceQuery }) {
  const t = await getI18n();
  const { m } = t;
  const commodity = query.commodity!;
  if (!query.state) {
    const states = await getStateGroups({ commodity, date: query.date });
    return (
      <section aria-labelledby="by-state" className="space-y-3">
        <div>
          <h2 id="by-state" className="font-display text-xl font-semibold tracking-tight">{m.commodityPage.byState}</h2>
          <p className="text-sm text-muted-foreground">{m.home.byStateHint}</p>
        </div>
        <GroupTable rows={states.map((g) => ({ key: g.slug, href: `/prices/${g.slug}/${commodity}`, name: t.state(g.name),
          markets: g.markets, avgModal: g.avgModal, minPrice: g.minPrice, maxPrice: g.maxPrice }))} />
      </section>
    );
  }
  const prices = await getPrices(query);
  return (
    <section aria-labelledby="prices-heading" className="space-y-3">
      <h2 id="prices-heading" className="font-display text-xl font-semibold tracking-tight">{m.home.prices}</h2>
      <PriceTable rows={t.rows(prices.rows)} total={prices.total} query={query} hide={["state", "commodity"]} />
    </section>
  );
}

export default async function Home(props: PageProps<"/[lang]">) {
  return (
    <div className="space-y-8">
      <HomeHero />
      <Suspense
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-10 w-full max-w-md rounded-full" />
            <PriceTableSkeleton />
          </div>
        }
      >
        <Dashboard searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
