import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORIES } from "@/lib/categories";
import { getCommoditiesIndex } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Mandi Prices by Commodity",
  description: "All commodities traded in Indian APMC mandis, grouped by category: cereals, pulses, oilseeds, vegetables, fruits and spices.",
  alternates: { canonical: "/commodities" },
};

async function CommodityList() {
  const all = await getCommoditiesIndex();
  return (
    <div className="space-y-8">
      {CATEGORIES.map((cat) => {
        const items = all.filter((c) => c.category === cat);
        if (!items.length) return null;
        return (
          <section key={cat} aria-labelledby={`cat-${cat}`} className="space-y-2">
            <h2 id={`cat-${cat}`} className="text-lg font-semibold tracking-tight">
              {cat} <span className="text-sm font-normal text-muted-foreground">({items.length})</span>
            </h2>
            <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((c) => (
                <li key={c.slug}>
                  <Link href={`/commodity/${c.slug}`} className="flex items-baseline justify-between gap-3 border-b py-2 text-sm hover:text-primary">
                    <span className="truncate">{c.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {c.markets ? `${c.markets} mkts` : "—"}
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

export default function Page() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: "Commodities" }]} />
        <PageHeader title="Commodities" description="Every commodity with mandi prices, and how many markets reported it today." />
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <CommodityList />
      </Suspense>
    </div>
  );
}
