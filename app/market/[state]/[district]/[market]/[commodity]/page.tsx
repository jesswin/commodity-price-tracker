import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { DetailSkeleton } from "@/components/detail/detail-skeleton";
import { HistoryTable } from "@/components/detail/history-table";
import { PriceTrendChart } from "@/components/charts/price-trend-chart";
import { LinkList } from "@/components/detail/link-list";
import { SummaryCard } from "@/components/detail/summary-card";
import { FaqSection } from "@/components/seo/faq";
import { PriceTable } from "@/components/tables/price-table";
import { StarButton } from "@/components/watchlist/star-button";
import { commodityFaq } from "@/lib/faq";
import { formatDate } from "@/lib/format";
import {
  getCommodityBySlug, getCommodityGroups, getHistory, getLatestDate, getMarketBySlugs, getMarketGroups, getPrices, getSummary,
} from "@/lib/queries";
import { parseTableQuery } from "@/lib/search-params";

type Props = PageProps<"/market/[state]/[district]/[market]/[commodity]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { state, district, market, commodity } = await params;
  const [ref, c, date] = await Promise.all([getMarketBySlugs(state, district, market), getCommodityBySlug(commodity), getLatestDate()]);
  if (!ref || !c) return { title: "Not found", robots: { index: false } };
  const day = date ? ` (${formatDate(date)})` : "";
  return {
    title: `${c.name} Price in ${ref.market.name} Today${day}`,
    description: `${c.name} rate today at ${ref.market.name}, ${ref.district.name} (${ref.state.name}) with price history: min, max and modal per quintal and per kg.`,
    alternates: { canonical: `/market/${state}/${district}/${market}/${commodity}` },
  };
}

async function MarketCommodity({ params, searchParams }: Props) {
  const { state, district, market, commodity } = await params;
  const [ref, c] = await Promise.all([getMarketBySlugs(state, district, market), getCommodityBySlug(commodity)]);
  if (!ref || !c) notFound();
  const query = parseTableQuery(await searchParams);
  const scope = { state, district, market, commodity, date: query.date };
  const [summary, prices, history, otherMarkets, otherCommodities] = await Promise.all([
    getSummary(scope),
    getPrices({ ...query, state, district, market, commodity }),
    getHistory({ commodity, state, district, market }, 365),
    getMarketGroups({ state, commodity, date: query.date }),
    getCommodityGroups({ state, district, market, date: query.date }),
  ]);
  const marketBase = `/market/${state}/${district}/${market}`;
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Breadcrumbs items={[
          { name: ref.state.name, href: `/prices/${state}` },
          { name: ref.market.name, href: marketBase },
          { name: c.name },
        ]} />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <PageHeader title={`${c.name} price in ${ref.market.name} today`} description={`${ref.district.name}, ${ref.state.name} · ${c.category}`} />
          <StarButton withLabel item={{ state, district, market, commodity, marketName: ref.market.name, commodityName: c.name, place: `${ref.district.name}, ${ref.state.name}` }} />
        </div>
      </div>
      <SummaryCard title={`${c.name} at ${ref.market.name}`} summary={summary} />
      <section aria-labelledby="varieties" className="space-y-3">
        <h2 id="varieties" className="text-lg font-semibold tracking-tight">Today by variety</h2>
        <PriceTable rows={prices.rows} total={prices.total} query={query} hide={["state", "district", "market", "commodity"]} scope={{ state, district, market, commodity }}
          emptyMessage="No data reported today for this market." />
      </section>
      <section aria-labelledby="history" className="space-y-3">
        <h2 id="history" className="text-lg font-semibold tracking-tight">Price history</h2>
        {history.length > 1 ? (
          <>
            <div className="rounded-lg border bg-card p-4"><PriceTrendChart points={history} /></div>
            <HistoryTable points={history} />
          </>
        ) : (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            History builds up from our daily snapshots{history[0] ? `, which started on ${formatDate(history[0].date)}` : ""}. Check back tomorrow for a trend.
          </p>
        )}
      </section>
      <LinkList
        title={`Other markets for ${c.name} in ${ref.state.name}`}
        items={otherMarkets.filter((m) => m.slug !== market || m.districtSlug !== district)
          .map((m) => ({ href: `/market/${m.stateSlug}/${m.districtSlug}/${m.slug}/${commodity}`, label: m.name, sub: m.district, price: m.avgModal }))}
        empty={`No other market in ${ref.state.name} reported ${c.name} today.`}
      />
      <LinkList
        title={`Other commodities in ${ref.market.name}`}
        items={otherCommodities.filter((g) => g.slug !== commodity).map((g) => ({ href: `${marketBase}/${g.slug}`, label: g.name, price: g.avgModal }))}
        empty="No other commodities reported today."
      />
      <FaqSection items={commodityFaq(c.name, ref.market.name, summary)} />
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <MarketCommodity {...props} />
    </Suspense>
  );
}
