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
import { getI18n } from "@/lib/i18n/server";
import { getCommodityBySlug, getCommodityGroups, getHistory, getLatestDate, getPrices, getStateBySlug, getStateGroups, getSummary } from "@/lib/queries";
import { parseTableQuery } from "@/lib/search-params";

type Props = PageProps<"/[lang]/prices/[state]/[commodity]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { state, commodity } = await params;
  const [s, c, date, t] = await Promise.all([getStateBySlug(state), getCommodityBySlug(commodity), getLatestDate(), getI18n()]);
  if (!s || !c) return { title: t.m.notFound.meta, robots: { index: false } };
  const day = date ? ` (${t.date(date)})` : "";
  const v = { state: t.state(s.name), commodity: t.commodity(c.name), day };
  return {
    title: t.f(t.m.stateCommodityPage.metaTitle, v),
    description: t.f(t.m.stateCommodityPage.metaDescription, v),
    alternates: { canonical: `/prices/${s.slug}/${c.slug}` },
  };
}

async function StateCommodity({ params, searchParams }: Props) {
  const { state, commodity } = await params;
  const [s, c, t] = await Promise.all([getStateBySlug(state), getCommodityBySlug(commodity), getI18n()]);
  if (!s || !c) notFound();
  const { m } = t;
  const p = m.stateCommodityPage;
  const query = parseTableQuery(await searchParams);
  const scope = { state, commodity, date: query.date };
  const [summary, prices, otherStates, otherCommodities, history] = await Promise.all([
    getSummary(scope),
    getPrices({ ...query, state, commodity }),
    getStateGroups({ commodity, date: query.date }),
    getCommodityGroups({ state, date: query.date }),
    getHistory({ commodity, state }, 365),
  ]);
  const v = { state: t.state(s.name), commodity: t.commodity(c.name) };
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: v.state, href: `/prices/${s.slug}` }, { name: v.commodity }]} />
        <PageHeader produce={c} title={t.f(p.title, v)} description={t.f(p.description, { ...v, category: t.category(c.category) })} />
      </div>
      <SummaryCard title={t.f(p.summary, v)} summary={summary} />
      <section aria-labelledby="trend" className="space-y-3">
        <h2 id="trend" className="font-display text-xl font-semibold tracking-tight">{t.f(p.trend, v)}</h2>
        <div className="rounded-2xl border bg-card p-4 sm:p-5"><PriceTrendChart points={history} /></div>
      </section>
      <section aria-labelledby="markets" className="space-y-3">
        <h2 id="markets" className="font-display text-xl font-semibold tracking-tight">{p.byMarket}</h2>
        <PriceTable rows={t.rows(prices.rows)} total={prices.total} query={query} hide={["state", "commodity"]} scope={{ state, commodity }}
          emptyMessage={t.f(p.empty, v)} />
      </section>
      <LinkList
        title={t.f(p.otherStates, v)}
        items={otherStates.filter((g) => g.slug !== s.slug).map((g) => ({ href: `/prices/${g.slug}/${c.slug}`, label: t.state(g.name), price: g.avgModal }))}
        empty={t.f(p.otherStatesEmpty, v)}
      />
      <LinkList
        title={t.f(p.otherCommodities, v)}
        items={otherCommodities.filter((g) => g.slug !== c.slug).map((g) => ({ href: `/prices/${s.slug}/${g.slug}`, label: t.commodity(g.name), price: g.avgModal }))}
      />
      <FaqSection items={commodityFaq(t, v.commodity, v.state, summary)} />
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
