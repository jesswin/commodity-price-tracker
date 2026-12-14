import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORIES } from "@/lib/categories";
import { getCommoditiesIndex, getCommodityGroups } from "@/lib/queries";
import { CropGrid, type CropCard } from "@/components/price/crop-grid";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.commoditiesPage.metaTitle, description: m.commoditiesPage.metaDescription, alternates: { canonical: "/commodities" } };
}

async function CommodityList() {
  const [index, groups, t] = await Promise.all([getCommoditiesIndex(), getCommodityGroups({}), getI18n()]);
  const avg = new Map(groups.map((g) => [g.slug, g.avgModal]));
  const rows: CropCard[] = index.map((c) => {
    const name = t.commodity(c.name);
    return { slug: c.slug, name, alt: name !== c.name ? c.name : undefined, category: c.category, markets: c.markets, avg: avg.get(c.slug) ?? null };
  });
  const categories = CATEGORIES.filter((c) => rows.some((i) => i.category === c)).map((c) => ({ slug: c, name: t.category(c) }));
  return <CropGrid rows={rows} base="/commodity" categories={categories} />;
}

export default async function Page() {
  const { m } = await getI18n();
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: m.nav.commodities }]} />
        <PageHeader emoji="leafy-green" title={m.nav.commodities} description={m.commoditiesPage.description} />
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <CommodityList />
      </Suspense>
    </div>
  );
}
