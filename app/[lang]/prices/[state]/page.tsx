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
import { getI18n } from "@/lib/i18n/server";
import { getCommodityGroups, getLatestDate, getPrices, getStateBySlug, getSummary } from "@/lib/queries";
import { parseTableQuery } from "@/lib/search-params";

type Props = PageProps<"/[lang]/prices/[state]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { state } = await params;
  const [s, date, t] = await Promise.all([getStateBySlug(state), getLatestDate(), getI18n()]);
  if (!s) return { title: t.m.statePage.notFound, robots: { index: false } };
  const day = date ? ` (${t.date(date)})` : "";
  const name = t.state(s.name);
  return {
    title: t.f(t.m.statePage.metaTitle, { state: name, day }),
    description: t.f(t.m.statePage.metaDescription, { state: name }),
    alternates: { canonical: `/prices/${s.slug}` },
  };
}

async function StatePrices({ params, searchParams }: Props) {
  const { state } = await params;
  const [s, t] = await Promise.all([getStateBySlug(state), getI18n()]);
  if (!s) notFound();
  const { m } = t;
  const query = parseTableQuery(await searchParams);
  const scope = { state, date: query.date };
  const [summary, groups, prices] = await Promise.all([
    getSummary(scope),
    getCommodityGroups(scope),
    getPrices({ ...query, state }),
  ]);
  const name = t.state(s.name);
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: m.nav.states, href: "/states" }, { name }]} />
        <PageHeader
          title={t.f(m.statePage.title, { state: name })}
          description={summary.date
            ? t.f(m.statePage.description, {
              commodities: t.p(m.common.commoditiesCount, summary.commodities),
              markets: t.p(m.common.marketsCount, summary.markets),
              date: t.date(summary.date),
            })
            : t.f(m.statePage.noneYet, { state: name })}
        />
      </div>
      <section aria-labelledby="by-commodity" className="space-y-3">
        <h2 id="by-commodity" className="text-lg font-semibold tracking-tight">{m.statePage.byCommodity}</h2>
        {groups.length ? (
          <GroupTable
            nameLabel={m.common.commodity}
            caption={t.f(m.statePage.caption, { state: name })}
            rows={groups.map((g) => ({
              key: g.slug, href: `/prices/${s.slug}/${g.slug}`, name: t.commodity(g.name), sub: t.category(g.category), produce: g,
              markets: g.markets, avgModal: g.avgModal, minPrice: g.minPrice, maxPrice: g.maxPrice,
            }))}
          />
        ) : (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{t.f(m.statePage.noData, { state: name })}</p>
        )}
      </section>
      <section aria-labelledby="all-prices" className="space-y-3">
        <h2 id="all-prices" className="text-lg font-semibold tracking-tight">{m.statePage.allPrices}</h2>
        <PriceTable rows={t.rows(prices.rows)} total={prices.total} query={query} hide={["state"]} scope={{ state }}
          emptyMessage={t.f(m.statePage.noData, { state: name })} />
      </section>
      <FaqSection items={placeFaq(t, name, summary)} />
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
