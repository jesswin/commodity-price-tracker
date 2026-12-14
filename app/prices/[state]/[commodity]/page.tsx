import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { DetailSkeleton } from "@/components/detail/detail-skeleton";
import { LinkList } from "@/components/detail/link-list";
import { SummaryCard } from "@/components/detail/summary-card";
import { PriceTrendChart } from "@/components/charts/price-trend-chart";
import { FaqSection } from "@/components/seo/faq";
import { PriceTable } from "@/components/tables/price-table";
import { commodityFaq } from "@/lib/faq";
import { formatDate } from "@/lib/format";
import { getCommodityBySlug, getCommodityGroups, getHistory, getLatestDate, getPrices, getStateBySlug, getStateGroups, getSummary } from "@/lib/queries";
import { parseTableQuery } from "@/lib/search-params";

type Props = PageProps<"/prices/[state]/[commodity]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { state, commodity } = await params;
  const [s, c, date] = await Promise.all([getStateBySlug(state), getCommodityBySlug(commodity), getLatestDate()]);
  if (!s || !c) return { title: "Not found", robots: { index: false } };
  const day = date ? ` (${formatDate(date)})` : "";
  return {
    title: `${c.name} Mandi Price in ${s.name} Today${day}`,
    description: `${c.name} prices today in every ${s.name} mandi: min, max and modal price per quintal, per kg and per ton.`,
    alternates: { canonical: `/prices/${s.slug}/${c.slug}` },
  };
}

async function StateCommodity({ params, searchParams }: Props) {
  const { state, commodity } = await params;
  const [s, c] = await Promise.all([getStateBySlug(state), getCommodityBySlug(commodity)]);
  if (!s || !c) notFound();
  const query = parseTableQuery(await searchParams);
  const scope = { state, commodity, date: query.date };
  const [summary, prices, otherStates, otherCommodities, history] = await Promise.all([
    getSummary(scope),
    getPrices({ ...query, state, commodity }),
    getStateGroups({ commodity, date: query.date }),
    getCommodityGroups({ state, date: query.date }),
    getHistory({ commodity, state }, 365),
  ]);
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: s.name, href: `/prices/${s.slug}` }, { name: c.name }]} />
        <PageHeader title={`${c.name} mandi price in ${s.name} today`} description={`${c.category} · prices from APMC markets across ${s.name}`} />
      </div>
      <SummaryCard title={`${c.name} in ${s.name}`} summary={summary} />
      <section aria-labelledby="trend" className="space-y-3">
        <h2 id="trend" className="text-lg font-semibold tracking-tight">Price trend in {s.name}</h2>
        <div className="rounded-lg border bg-card p-4"><PriceTrendChart points={history} /></div>
      </section>
      <section aria-labelledby="markets" className="space-y-3">
        <h2 id="markets" className="text-lg font-semibold tracking-tight">Prices by market</h2>
        <PriceTable rows={prices.rows} total={prices.total} query={query} hide={["state", "commodity"]} scope={{ state, commodity }}
          emptyMessage={`No ${c.name} prices reported today in ${s.name}.`} />
      </section>
      <LinkList
        title={`${c.name} in other states`}
        items={otherStates.filter((g) => g.slug !== s.slug).map((g) => ({ href: `/prices/${g.slug}/${c.slug}`, label: g.name, price: g.avgModal }))}
        empty={`No other state reported ${c.name} today.`}
      />
      <LinkList
        title={`Other commodities in ${s.name}`}
        items={otherCommodities.filter((g) => g.slug !== c.slug).map((g) => ({ href: `/prices/${s.slug}/${g.slug}`, label: g.name, price: g.avgModal }))}
      />
      <FaqSection items={commodityFaq(c.name, s.name, summary)} />
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <StateCommodity {...props} />
    </Suspense>
  );
}
