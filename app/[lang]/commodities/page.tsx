import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORIES } from "@/lib/categories";
import { getCommoditiesIndex, getCommodityGroups } from "@/lib/queries";
import { CommodityGrid, type GridItem } from "@/components/price/commodity-grid";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.commoditiesPage.metaTitle, description: m.commoditiesPage.metaDescription, alternates: { canonical: "/commodities" } };
}

async function CommodityList() {
  const [index, groups, t] = await Promise.all([getCommoditiesIndex(), getCommodityGroups({}), getI18n()]);
  const avg = new Map(groups.map((g) => [g.slug, g.avgModal]));
  const collator = new Intl.Collator(t.locale);
  // Most-traded first, so the crops people look for are at the top; the rest follow A–Z.
  const items: GridItem[] = index
    .map((c) => {
      const name = t.commodity(c.name);
      return { slug: c.slug, name, alt: name !== c.name ? c.name : undefined, category: c.category,
        categoryLabel: t.category(c.category), markets: c.markets, avg: avg.get(c.slug) ?? null };
    })
    .sort((a, b) => b.markets - a.markets || collator.compare(a.name, b.name));
  const categories = CATEGORIES.filter((c) => items.some((i) => i.category === c)).map((c) => ({ slug: c, name: t.category(c) }));
  return <CommodityGrid items={items} categories={categories} />;
}

export default async function Page() {
  const { m } = await getI18n();
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: m.nav.commodities }]} />
        <PageHeader title={m.nav.commodities} description={m.commoditiesPage.description} />
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <CommodityList />
      </Suspense>
    </div>
  );
}
