import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getMarketsIndex } from "@/lib/queries";
import { MarketsBrowser, type MarketItem } from "@/components/markets/markets-browser";
import { getI18n } from "@/lib/i18n/server";
import { pictureName } from "@/lib/produce";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.marketsPage.metaTitle, description: m.marketsPage.metaDescription, alternates: { canonical: "/markets" } };
}

async function MarketList() {
  const [markets, t] = await Promise.all([getMarketsIndex(), getI18n()]);
  const collator = new Intl.Collator(t.locale);
  const items: MarketItem[] = markets.map((x) => ({
    slug: x.slug, name: x.name, district: x.district, districtSlug: x.districtSlug,
    state: t.state(x.state), stateSlug: x.stateSlug, crops: x.commodities,
    // Picture names, de-duplicated so a collage doesn't show four cucumbers.
    top: [...new Set(x.top.map((c) => pictureName(c.slug, c.category)))],
  }));
  const counts = new Map<string, { slug: string; name: string; count: number }>();
  for (const x of items) {
    const s = counts.get(x.stateSlug) ?? { slug: x.stateSlug, name: x.state, count: 0 };
    s.count++;
    counts.set(x.stateSlug, s);
  }
  const states = [...counts.values()].sort((a, b) => collator.compare(a.name, b.name));
  return <MarketsBrowser markets={items} states={states} />;
}

export default async function Page() {
  const { m } = await getI18n();
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: m.nav.markets }]} />
        <PageHeader emoji="honey-pot" title={m.nav.markets} description={m.marketsPage.description} />
      </div>
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <MarketList />
      </Suspense>
    </div>
  );
}
