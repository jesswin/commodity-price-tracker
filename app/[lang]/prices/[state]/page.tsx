import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { DetailSkeleton } from "@/components/detail/detail-skeleton";
import { CropGrid } from "@/components/price/crop-grid";
import { CATEGORIES } from "@/lib/categories";
import { FaqSection } from "@/components/seo/faq";
import { placeFaq } from "@/lib/faq";
import { getI18n } from "@/lib/i18n/server";
import { getCommodityGroups, getLatestDate, getStateBySlug, getSummary } from "@/lib/queries";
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
  const { date } = parseTableQuery(await searchParams);
  const scope = { state, date };
  const [summary, groups] = await Promise.all([getSummary(scope), getCommodityGroups(scope)]);
  const name = t.state(s.name);
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: m.nav.states, href: "/states" }, { name }]} />
        <PageHeader
          emoji="sheaf-of-rice"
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
        <h2 id="by-commodity" className="font-display text-xl font-semibold tracking-tight">{m.statePage.byCommodity}</h2>
        {groups.length ? (
          <CropGrid base={`/prices/${s.slug}`}
            categories={CATEGORIES.filter((c) => groups.some((g) => g.category === c)).map((c) => ({ slug: c, name: t.category(c) }))}
            rows={groups.map((g) => {
              const n = t.commodity(g.name);
              return { slug: g.slug, name: n, alt: n !== g.name ? g.name : undefined, category: g.category, markets: g.markets, avg: g.avgModal };
            })} />
        ) : (
          <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t.f(m.statePage.noData, { state: name })}</p>
        )}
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
