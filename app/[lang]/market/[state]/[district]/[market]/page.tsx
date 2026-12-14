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
import { getI18n } from "@/lib/i18n/server";
import { getLatestDate, getMarketBySlugs, getMarketGroups, getPrices, getSummary } from "@/lib/queries";
import { parseTableQuery } from "@/lib/search-params";

type Props = PageProps<"/[lang]/market/[state]/[district]/[market]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { state, district, market } = await params;
  const [ref, date, t] = await Promise.all([getMarketBySlugs(state, district, market), getLatestDate(), getI18n()]);
  if (!ref) return { title: t.m.marketPage.notFound, robots: { index: false } };
  const day = date ? ` (${t.date(date)})` : "";
  const v = { market: ref.market.name, district: ref.district.name, state: t.state(ref.state.name), day };
  return {
    title: t.f(t.m.marketPage.metaTitle, v),
    description: t.f(t.m.marketPage.metaDescription, v),
    alternates: { canonical: `/market/${state}/${district}/${market}` },
  };
}

async function MarketPrices({ params, searchParams }: Props) {
  const { state, district, market } = await params;
  const [ref, t] = await Promise.all([getMarketBySlugs(state, district, market), getI18n()]);
  if (!ref) notFound();
  const { m } = t;
  const p = m.marketPage;
  const query = parseTableQuery(await searchParams);
  const scope = { state, district, market, date: query.date };
  const [summary, prices, nearby] = await Promise.all([
    getSummary(scope),
    getPrices({ ...query, state, district, market }),
    getMarketGroups({ state, district, date: query.date }),
  ]);
  const base = `/market/${state}/${district}/${market}`;
  const v = { market: ref.market.name, district: ref.district.name, state: t.state(ref.state.name) };
  const rows = t.rows(prices.rows);
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Breadcrumbs items={[
          { name: v.state, href: `/prices/${state}` },
          { name: v.district, href: `/markets#${state}-${district}` },
          { name: v.market },
        ]} />
        <PageHeader
          title={t.f(p.title, v)}
          description={`${v.district}, ${v.state}${summary.date && summary.rows
            ? ` · ${t.f(p.count, { commodities: t.p(m.common.commoditiesCount, summary.commodities), date: t.date(summary.date) })}`
            : ""}`}
        />
      </div>
      <section aria-labelledby="today" className="space-y-3">
        <h2 id="today" className="text-lg font-semibold tracking-tight">{p.today}</h2>
        <PriceTable rows={rows} total={prices.total} query={query} hide={["state", "district", "market"]} scope={{ state, district, market }}
          emptyMessage={p.empty} />
      </section>
      <LinkList
        title={t.f(p.otherMarkets, v)}
        items={nearby.filter((g) => g.slug !== market).map((g) => ({ href: `/market/${state}/${district}/${g.slug}`, label: g.name, sub: t.p(m.common.pricesCount, g.rows) }))}
        empty={t.f(p.otherMarketsEmpty, v)}
      />
      <LinkList
        title={p.commodities}
        items={[...new Map(rows.map((r) => [r.commoditySlug, r])).values()].map((r) => ({ href: `${base}/${r.commoditySlug}`, label: r.commodity }))}
        empty={p.commoditiesEmpty}
      />
      <FaqSection items={placeFaq(t, v.market, summary)} />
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
