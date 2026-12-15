import type { Metadata } from "next";
import Link from "next/link";
import { Globe2 } from "lucide-react";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { DetailSkeleton } from "@/components/detail/detail-skeleton";
import { ProductBrowser } from "@/components/exim/product-browser";
import { SourceBadge } from "@/components/exim/source-badge";
import { Term } from "@/components/exim/term";
import { getI18n } from "@/lib/i18n/server";
import { getHsIndex, getSubcodeIndex, SOURCE_NAME } from "@/lib/exim/queries";
import { hsShortName } from "@/lib/exim/hs-visual";

export async function generateMetadata(): Promise<Metadata> {
  const [{ m, f }, items] = await Promise.all([getI18n(), getHsIndex()]);
  return {
    title: m.exim.indexMetaTitle,
    description: f(m.exim.indexMetaDescription, { count: items.length }),
    alternates: { canonical: "/export" },
  };
}

async function ExportIndex() {
  const [{ m, f }, items, children] = await Promise.all([getI18n(), getHsIndex(), getSubcodeIndex()]);
  const subsOf = new Map<string, { code: string; name: string; usd: number | null }[]>();
  for (const c of children) {
    const list = subsOf.get(c.parent) ?? [];
    list.push({ code: c.code, name: hsShortName(c.description), usd: c.indiaUsd });
    subsOf.set(c.parent, list);
  }
  const year = Math.max(0, ...items.map((i) => i.year ?? 0));
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: m.exim.indexTitle }]} />
        <PageHeader emoji="globe" title={m.exim.indexTitle} description={m.exim.indexDescription} />
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/export/countries" className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-card px-3 text-sm font-medium hover:bg-accent">
            <Globe2 className="size-4" aria-hidden />{m.exim.countries.browse}
          </Link>
          <p className="text-xs text-muted-foreground"><Term id="hs" /></p>
        </div>
      </div>
      <ProductBrowser items={items.map((i) => ({
        code: i.code, name: i.name ?? i.description, description: i.description, keywords: i.keywords,
        worldImportsUsd: i.worldImportsUsd, indiaExportsUsd: i.indiaExportsUsd, year: i.year, children: i.children,
        subs: subsOf.get(i.code) ?? [],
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
