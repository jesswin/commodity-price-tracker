import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { DetailSkeleton } from "@/components/detail/detail-skeleton";
import { GroupTable } from "@/components/detail/group-table";
import { StateComparisonChart } from "@/components/charts/state-comparison-chart";
import { PriceTrendChart } from "@/components/charts/price-trend-chart";
import { SummaryCard } from "@/components/detail/summary-card";
import { FaqSection } from "@/components/seo/faq";
import { PriceTable } from "@/components/tables/price-table";
import { commodityFaq } from "@/lib/faq";
import { ExportView } from "@/components/exim/export-view";
import { HubTabs } from "@/components/exim/hub-tabs";
import { HS_SEED, MANDI_HS6 } from "@/lib/exim/hs-seed";
import { getHs } from "@/lib/exim/queries";
import { getI18n, getLocale } from "@/lib/i18n/server";
import { getCommodityBySlug, getHistory, getLatestDate, getPrices, getStateGroups, getSummary } from "@/lib/queries";
import { parseTableQuery } from "@/lib/search-params";

type Props = PageProps<"/[lang]/commodity/[commodity]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { commodity } = await params;
  const [c, date, t] = await Promise.all([getCommodityBySlug(commodity), getLatestDate(), getI18n()]);
  if (!c) return { title: t.m.commodityPage.notFound, robots: { index: false } };
  const day = date ? ` (${t.date(date)})` : "";
  const v = { commodity: t.commodity(c.name), day };
  return {
    title: t.f(t.m.commodityPage.metaTitle, v),
    description: t.f(t.m.commodityPage.metaDescription, v),
    alternates: { canonical: `/commodity/${c.slug}` },
  };
}

async function CommodityPrices({ params, searchParams }: Props) {
  const { commodity } = await params;
  const [c, t] = await Promise.all([getCommodityBySlug(commodity), getI18n()]);
  if (!c) notFound();
  const { m } = t;
  const p = m.commodityPage;
  const query = parseTableQuery(await searchParams);
  // The product's HS code, when this mandi commodity is one we track for exports.
  const hsCode = MANDI_HS6[commodity] ?? HS_SEED.find((s) => s.mandi?.includes(commodity))?.code ?? null;
  const [summary, states, prices, history, hs, locale] = await Promise.all([
    getSummary({ commodity, date: query.date }),
    getStateGroups({ commodity, date: query.date }),
    getPrices({ ...query, commodity }),
    getHistory({ commodity }, 365),
    hsCode ? getHs(hsCode).catch(() => null) : Promise.resolve(null),
    getLocale(),
  ]);
  const v = { commodity: t.commodity(c.name) };
  const localStates = states.map((g) => ({ ...g, name: t.state(g.name) }));
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: m.nav.commodities, href: "/commodities" }, { name: v.commodity }]} />
        <PageHeader produce={c} title={t.f(p.title, v)} description={t.f(p.description, { category: t.category(c.category) })} />
        {hs && <HubTabs active="domestic" mandiSlug={c.slug} hs={hs.code} t={t} />}
      </div>
      <SummaryCard title={t.f(p.summary, v)} summary={summary} />
      {hs && <ExportView hs={hs} avgModal={summary.avgModal} t={t} locale={locale} />}
      <section aria-labelledby="by-state" className="space-y-3">
        <h2 id="by-state" className="font-display text-xl font-semibold tracking-tight">{p.byState}</h2>
        {states.length > 1 ? (
          // The chart's rows link to each state, so it doubles as the list.
          <div className="rounded-2xl border bg-card p-4 sm:p-5"><StateComparisonChart states={localStates} commoditySlug={c.slug} overall={summary.avgModal} /></div>
        ) : states.length ? (
          <GroupTable
            caption={t.f(p.caption, v)}
            rows={localStates.map((g) => ({ key: g.slug, href: `/prices/${g.slug}/${c.slug}`, name: g.name, markets: g.markets, avgModal: g.avgModal, minPrice: g.minPrice, maxPrice: g.maxPrice }))}
          />
        ) : (
          <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t.f(p.none, v)}</p>
        )}
      </section>
      <section aria-labelledby="trend" className="space-y-3">
        <h2 id="trend" className="font-display text-xl font-semibold tracking-tight">{p.trend}</h2>
        <div className="rounded-2xl border bg-card p-4 sm:p-5"><PriceTrendChart points={history} /></div>
      </section>
      <section aria-labelledby="all" className="space-y-3">
        <h2 id="all" className="font-display text-xl font-semibold tracking-tight">{p.allMarkets}</h2>
        <PriceTable rows={t.rows(prices.rows)} total={prices.total} query={query} hide={["commodity"]} scope={{ commodity }}
          emptyMessage={t.f(p.none, v)} />
      </section>
      <FaqSection items={commodityFaq(t, v.commodity, m.common.india, summary)} />
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <CommodityPrices {...props} />
    </Suspense>
  );
}
