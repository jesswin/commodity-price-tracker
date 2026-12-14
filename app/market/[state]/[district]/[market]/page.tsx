import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { DetailSkeleton } from "@/components/detail/detail-skeleton";
import { LinkList } from "@/components/detail/link-list";
import { FaqSection } from "@/components/seo/faq";
import { PriceTable } from "@/components/tables/price-table";
import { placeFaq } from "@/lib/faq";
import { formatDate } from "@/lib/format";
import { getLatestDate, getMarketBySlugs, getMarketGroups, getPrices, getSummary } from "@/lib/queries";
import { parseTableQuery } from "@/lib/search-params";

type Props = PageProps<"/market/[state]/[district]/[market]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { state, district, market } = await params;
  const [ref, date] = await Promise.all([getMarketBySlugs(state, district, market), getLatestDate()]);
  if (!ref) return { title: "Market not found", robots: { index: false } };
  const day = date ? ` (${formatDate(date)})` : "";
  return {
    title: `${ref.market.name} Mandi Prices Today${day}`,
    description: `Today's prices of every commodity at ${ref.market.name}, ${ref.district.name}, ${ref.state.name}: min, max and modal rates.`,
    alternates: { canonical: `/market/${state}/${district}/${market}` },
  };
}

async function MarketPrices({ params, searchParams }: Props) {
  const { state, district, market } = await params;
  const ref = await getMarketBySlugs(state, district, market);
  if (!ref) notFound();
  const query = parseTableQuery(await searchParams);
  const scope = { state, district, market, date: query.date };
  const [summary, prices, nearby] = await Promise.all([
    getSummary(scope),
    getPrices({ ...query, state, district, market }),
    getMarketGroups({ state, district, date: query.date }),
  ]);
  const base = `/market/${state}/${district}/${market}`;
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Breadcrumbs items={[
          { name: ref.state.name, href: `/prices/${state}` },
          { name: ref.district.name, href: `/markets#${state}-${district}` },
          { name: ref.market.name },
        ]} />
        <PageHeader
          title={`${ref.market.name} mandi prices today`}
          description={`${ref.district.name}, ${ref.state.name}${summary.date && summary.rows ? ` · ${summary.commodities} commodities on ${formatDate(summary.date)}` : ""}`}
        />
      </div>
      <section aria-labelledby="today" className="space-y-3">
        <h2 id="today" className="text-lg font-semibold tracking-tight">Today&apos;s prices</h2>
        <PriceTable rows={prices.rows} total={prices.total} query={query} hide={["state", "district", "market"]} scope={{ state, district, market }}
          emptyMessage="No data reported today for this market." />
      </section>
      <LinkList
        title={`Other markets in ${ref.district.name}`}
        items={nearby.filter((m) => m.slug !== market).map((m) => ({ href: `/market/${state}/${district}/${m.slug}`, label: m.name, sub: `${m.rows} prices` }))}
        empty={`No other market in ${ref.district.name} reported today.`}
      />
      <LinkList
        title="Commodities at this market"
        items={[...new Map(prices.rows.map((r) => [r.commoditySlug, r])).values()].map((r) => ({ href: `${base}/${r.commoditySlug}`, label: r.commodity }))}
        empty="No commodities reported today."
      />
      <FaqSection items={placeFaq(ref.market.name, summary)} />
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <MarketPrices {...props} />
    </Suspense>
  );
}
