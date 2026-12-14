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
import { getI18n } from "@/lib/i18n/server";
import {
  getCommodityBySlug, getCommodityGroups, getHistory, getLatestDate, getMarketBySlugs, getMarketGroups, getPrices, getSummary,
} from "@/lib/queries";
import { parseTableQuery } from "@/lib/search-params";

type Props = PageProps<"/[lang]/market/[state]/[district]/[market]/[commodity]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { state, district, market, commodity } = await params;
  const [ref, c, date, t] = await Promise.all([getMarketBySlugs(state, district, market), getCommodityBySlug(commodity), getLatestDate(), getI18n()]);
  if (!ref || !c) return { title: t.m.notFound.meta, robots: { index: false } };
  const day = date ? ` (${t.date(date)})` : "";
  const v = { commodity: t.commodity(c.name), market: ref.market.name, district: ref.district.name, state: t.state(ref.state.name), day };
  return {
    title: t.f(t.m.marketCommodityPage.metaTitle, v),
    description: t.f(t.m.marketCommodityPage.metaDescription, v),
    alternates: { canonical: `/market/${state}/${district}/${market}/${commodity}` },
  };
}

async function MarketCommodity({ params, searchParams }: Props) {
  const { state, district, market, commodity } = await params;
  const [ref, c, t] = await Promise.all([getMarketBySlugs(state, district, market), getCommodityBySlug(commodity), getI18n()]);
  if (!ref || !c) notFound();
  const { m } = t;
  const p = m.marketCommodityPage;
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
  const v = { commodity: t.commodity(c.name), market: ref.market.name, district: ref.district.name, state: t.state(ref.state.name) };
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Breadcrumbs items={[
          { name: v.state, href: `/prices/${state}` },
          { name: v.market, href: marketBase },
          { name: v.commodity },
        ]} />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <PageHeader produce={c} title={t.f(p.title, v)} description={`${v.district}, ${v.state} · ${t.category(c.category)}`} />
          <StarButton withLabel item={{ state, district, market, commodity, marketName: v.market, commodityName: v.commodity, place: `${v.district}, ${v.state}` }} />
        </div>
      </div>
      <SummaryCard title={t.f(p.summary, v)} summary={summary} />
      <section aria-labelledby="varieties" className="space-y-3">
        <h2 id="varieties" className="font-display text-xl font-semibold tracking-tight">{p.byVariety}</h2>
        <PriceTable rows={t.rows(prices.rows)} total={prices.total} query={query} hide={["state", "district", "market", "commodity"]} scope={{ state, district, market, commodity }}
          emptyMessage={m.marketPage.empty} />
      </section>
      <section aria-labelledby="history" className="space-y-3">
        <h2 id="history" className="font-display text-xl font-semibold tracking-tight">{p.history}</h2>
        {history.length > 1 ? (
          <>
            <div className="rounded-2xl border bg-card p-4 sm:p-5"><PriceTrendChart points={history} /></div>
            <HistoryTable points={history} />
          </>
        ) : (
          <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            {history[0] ? t.f(p.historySince, { date: t.date(history[0].date) }) : p.historyEmpty}
          </p>
        )}
      </section>
      <LinkList
        title={t.f(p.otherMarkets, v)}
        items={otherMarkets.filter((g) => g.slug !== market || g.districtSlug !== district)
          .map((g) => ({ href: `/market/${g.stateSlug}/${g.districtSlug}/${g.slug}/${commodity}`, label: g.name, sub: g.district, price: g.avgModal }))}
        empty={t.f(p.otherMarketsEmpty, v)}
      />
      <LinkList
        title={t.f(p.otherCommodities, v)}
        items={otherCommodities.filter((g) => g.slug !== commodity).map((g) => ({ href: `${marketBase}/${g.slug}`, label: t.commodity(g.name), price: g.avgModal }))}
        empty={p.otherCommoditiesEmpty}
      />
      <FaqSection items={commodityFaq(t, v.commodity, v.market, summary)} />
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
