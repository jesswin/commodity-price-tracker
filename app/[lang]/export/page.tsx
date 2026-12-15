import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { DetailSkeleton } from "@/components/detail/detail-skeleton";
import { ProductBrowser } from "@/components/exim/product-browser";
import { SourceBadge } from "@/components/exim/source-badge";
import { Term } from "@/components/exim/term";
import { getI18n } from "@/lib/i18n/server";
import { getHsIndex, SOURCE_NAME } from "@/lib/exim/queries";

export async function generateMetadata(): Promise<Metadata> {
  const [{ m, f }, items] = await Promise.all([getI18n(), getHsIndex()]);
  return {
    title: m.exim.indexMetaTitle,
    description: f(m.exim.indexMetaDescription, { count: items.length }),
    alternates: { canonical: "/export" },
  };
}

async function ExportIndex() {
  const [{ m, f }, items] = await Promise.all([getI18n(), getHsIndex()]);
  const year = Math.max(0, ...items.map((i) => i.year ?? 0));
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: m.exim.indexTitle }]} />
        <PageHeader title={m.exim.indexTitle} description={m.exim.indexDescription} />
        <p className="text-xs text-muted-foreground"><Term id="hs" /></p>
      </div>
      <ProductBrowser items={items.map((i) => ({
        code: i.code, name: i.name ?? i.description, description: i.description, keywords: i.keywords,
        worldImportsUsd: i.worldImportsUsd, indiaExportsUsd: i.indiaExportsUsd, year: i.year, children: i.children,
      }))} />
      {year > 0 && <SourceBadge text={f(m.exim.source, { period: year, source: SOURCE_NAME })} />}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ExportIndex />
    </Suspense>
  );
}
