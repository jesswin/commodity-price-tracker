import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { DetailSkeleton } from "@/components/detail/detail-skeleton";
import { GroupTable } from "@/components/detail/group-table";
import { StateComparisonChart } from "@/components/charts/state-comparison-chart";
import { SummaryCard } from "@/components/detail/summary-card";
import { FaqSection } from "@/components/seo/faq";
import { PriceTable } from "@/components/tables/price-table";
import { commodityFaq } from "@/lib/faq";
import { formatDate } from "@/lib/format";
import { getCommodityBySlug, getLatestDate, getPrices, getStateGroups, getSummary } from "@/lib/queries";
import { parseTableQuery } from "@/lib/search-params";

type Props = PageProps<"/commodity/[commodity]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { commodity } = await params;
  const [c, date] = await Promise.all([getCommodityBySlug(commodity), getLatestDate()]);
  if (!c) return { title: "Commodity not found", robots: { index: false } };
  const day = date ? ` (${formatDate(date)})` : "";
  return {
    title: `${c.name} Mandi Price in India Today${day}`,
    description: `Compare ${c.name} mandi prices across Indian states today: average modal, min and max price per quintal and per kg.`,
    alternates: { canonical: `/commodity/${c.slug}` },
  };
}

async function CommodityPrices({ params, searchParams }: Props) {
  const { commodity } = await params;
  const c = await getCommodityBySlug(commodity);
  if (!c) notFound();
  const query = parseTableQuery(await searchParams);
  const [summary, states, prices] = await Promise.all([
    getSummary({ commodity, date: query.date }),
    getStateGroups({ commodity, date: query.date }),
    getPrices({ ...query, commodity }),
  ]);
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: "Commodities", href: "/commodities" }, { name: c.name }]} />
        <PageHeader title={`${c.name} mandi price in India today`} description={`${c.category} · compared across states`} />
      </div>
      <SummaryCard title={`${c.name} across India`} summary={summary} />
      <section aria-labelledby="by-state" className="space-y-3">
        <h2 id="by-state" className="text-lg font-semibold tracking-tight">By state</h2>
        {states.length > 1 && (
          <div className="rounded-lg border bg-card p-4"><StateComparisonChart states={states} commoditySlug={c.slug} /></div>
        )}
        {states.length ? (
          <GroupTable
            nameLabel="State"
            caption={`${c.name} prices by state`}
            rows={states.map((g) => ({ key: g.slug, href: `/prices/${g.slug}/${c.slug}`, name: g.name, markets: g.markets, avgModal: g.avgModal, minPrice: g.minPrice, maxPrice: g.maxPrice }))}
          />
        ) : (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No {c.name} prices reported today.</p>
        )}
      </section>
      <section aria-labelledby="all" className="space-y-3">
        <h2 id="all" className="text-lg font-semibold tracking-tight">All markets</h2>
        <PriceTable rows={prices.rows} total={prices.total} query={query} hide={["commodity"]} scope={{ commodity }}
          emptyMessage={`No ${c.name} prices reported today.`} />
      </section>
      <FaqSection items={commodityFaq(c.name, "India", summary)} />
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
