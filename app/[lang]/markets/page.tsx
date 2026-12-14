import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getMarketsIndex, type MarketIndexRow } from "@/lib/queries";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.marketsPage.metaTitle, description: m.marketsPage.metaDescription, alternates: { canonical: "/markets" } };
}

async function MarketList() {
  const [markets, t] = await Promise.all([getMarketsIndex(), getI18n()]);
  const byState = new Map<string, { name: string; districts: Map<string, { name: string; markets: MarketIndexRow[] }> }>();
  for (const m of markets) {
    const st = byState.get(m.stateSlug) ?? { name: t.state(m.state), districts: new Map() };
    const dt = st.districts.get(m.districtSlug) ?? { name: m.district, markets: [] };
    dt.markets.push(m);
    st.districts.set(m.districtSlug, dt);
    byState.set(m.stateSlug, st);
  }
  return (
    <div className="space-y-4">
      <nav aria-label={t.m.marketsPage.jump} className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
        {[...byState].map(([slug, s]) => (
          <a key={slug} href={`#${slug}`} className="text-muted-foreground hover:text-primary">{s.name}</a>
        ))}
      </nav>
      {[...byState].map(([stateSlug, s]) => (
        <details key={stateSlug} id={stateSlug} className="group scroll-mt-20 rounded-lg border bg-card">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
            {s.name}
            <span className="text-xs text-muted-foreground">{t.p(t.m.common.marketsCount, [...s.districts.values()].reduce((n, d) => n + d.markets.length, 0))}</span>
          </summary>
          <div className="space-y-4 border-t px-4 py-3">
            {[...s.districts].map(([districtSlug, d]) => (
              <div key={districtSlug} id={`${stateSlug}-${districtSlug}`} className="scroll-mt-20">
                <h3 className="text-sm font-semibold">{d.name}</h3>
                <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {d.markets.map((m) => (
                    <li key={m.slug}>
                      <Link href={`/market/${stateSlug}/${districtSlug}/${m.slug}`}
                        className={m.commodities ? "hover:text-primary hover:underline" : "text-muted-foreground hover:text-primary"}>
                        {m.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}

export default async function Page() {
  const { m } = await getI18n();
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: m.nav.markets }]} />
        <PageHeader title={m.nav.markets} description={m.marketsPage.description} />
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <MarketList />
      </Suspense>
    </div>
  );
}
