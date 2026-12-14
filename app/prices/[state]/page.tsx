import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { DetailSkeleton } from "@/components/detail/detail-skeleton";
import { GroupTable } from "@/components/detail/group-table";
import { FaqSection } from "@/components/seo/faq";
import { PriceTable } from "@/components/tables/price-table";
import { placeFaq } from "@/lib/faq";
import { formatDate, formatNumber } from "@/lib/format";
import { getCommodityGroups, getLatestDate, getPrices, getStateBySlug, getSummary } from "@/lib/queries";
import { parseTableQuery } from "@/lib/search-params";

type Props = PageProps<"/prices/[state]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { state } = await params;
  const [s, date] = await Promise.all([getStateBySlug(state), getLatestDate()]);
  if (!s) return { title: "State not found", robots: { index: false } };
  const day = date ? ` (${formatDate(date)})` : "";
  return {
    title: `Mandi Prices in ${s.name} Today${day}`,
    description: `Today's APMC mandi prices for every commodity in ${s.name}: min, max and modal prices by market and district.`,
    alternates: { canonical: `/prices/${s.slug}` },
  };
}

async function StatePrices({ params, searchParams }: Props) {
  const { state } = await params;
  const s = await getStateBySlug(state);
  if (!s) notFound();
  const query = parseTableQuery(await searchParams);
  const scope = { state, date: query.date };
  const [summary, groups, prices] = await Promise.all([
    getSummary(scope),
    getCommodityGroups(scope),
    getPrices({ ...query, state }),
  ]);
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: "States", href: "/states" }, { name: s.name }]} />
        <PageHeader
          title={`Mandi prices in ${s.name} today`}
          description={summary.date
            ? `${formatNumber(summary.commodities)} commodities from ${formatNumber(summary.markets)} markets on ${formatDate(summary.date)}.`
            : `No prices reported in ${s.name} yet.`}
        />
      </div>
      <section aria-labelledby="by-commodity" className="space-y-3">
        <h2 id="by-commodity" className="text-lg font-semibold tracking-tight">By commodity</h2>
        {groups.length ? (
          <GroupTable
            nameLabel="Commodity"
            caption={`Commodity prices in ${s.name}`}
            rows={groups.map((g) => ({ key: g.slug, href: `/prices/${s.slug}/${g.slug}`, name: g.name, sub: g.category, markets: g.markets, avgModal: g.avgModal, minPrice: g.minPrice, maxPrice: g.maxPrice }))}
          />
        ) : (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No data reported today for {s.name}.</p>
        )}
      </section>
      <section aria-labelledby="all-prices" className="space-y-3">
        <h2 id="all-prices" className="text-lg font-semibold tracking-tight">All prices</h2>
        <PriceTable rows={prices.rows} total={prices.total} query={query} hide={["state"]} scope={{ state }}
          emptyMessage={`No data reported today for ${s.name}.`} />
      </section>
      <FaqSection items={placeFaq(s.name, summary)} />
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <StatePrices {...props} />
    </Suspense>
  );
}
