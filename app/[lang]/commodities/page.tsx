import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORIES } from "@/lib/categories";
import { getCommoditiesIndex } from "@/lib/queries";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.commoditiesPage.metaTitle, description: m.commoditiesPage.metaDescription, alternates: { canonical: "/commodities" } };
}

async function CommodityList() {
  const [index, t] = await Promise.all([getCommoditiesIndex(), getI18n()]);
  const collator = new Intl.Collator(t.locale);
  const all = index.map((c) => ({ ...c, name: t.commodity(c.name) })).sort((a, b) => collator.compare(a.name, b.name));
  return (
    <div className="space-y-8">
      {CATEGORIES.map((cat) => {
        const items = all.filter((c) => c.category === cat);
        if (!items.length) return null;
        return (
          <section key={cat} aria-labelledby={`cat-${cat}`} className="space-y-2">
            <h2 id={`cat-${cat}`} className="text-lg font-semibold tracking-tight">
              {t.category(cat)} <span className="text-sm font-normal text-muted-foreground">({items.length})</span>
            </h2>
            <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((c) => (
                <li key={c.slug}>
                  <Link href={`/commodity/${c.slug}`} className="flex items-baseline justify-between gap-3 border-b py-2 text-sm hover:text-primary">
                    <span className="truncate">{c.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {c.markets ? t.f(t.m.commoditiesPage.markets, { count: c.markets }) : "—"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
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
