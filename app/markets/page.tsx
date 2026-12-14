import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getMarketsIndex, type MarketIndexRow } from "@/lib/queries";

export const metadata: Metadata = {
  title: "APMC Mandis in India",
  description: "Every APMC mandi with prices, grouped by state and district.",
  alternates: { canonical: "/markets" },
};

async function MarketList() {
  const markets = await getMarketsIndex();
  const byState = new Map<string, { name: string; districts: Map<string, { name: string; markets: MarketIndexRow[] }> }>();
  for (const m of markets) {
    const st = byState.get(m.stateSlug) ?? { name: m.state, districts: new Map() };
    const dt = st.districts.get(m.districtSlug) ?? { name: m.district, markets: [] };
    dt.markets.push(m);
    st.districts.set(m.districtSlug, dt);
    byState.set(m.stateSlug, st);
  }
  return (
    <div className="space-y-4">
      <nav aria-label="Jump to state" className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
        {[...byState].map(([slug, s]) => (
          <a key={slug} href={`#${slug}`} className="text-muted-foreground hover:text-primary">{s.name}</a>
        ))}
      </nav>
      {[...byState].map(([stateSlug, s]) => (
        <details key={stateSlug} id={stateSlug} className="group scroll-mt-20 rounded-lg border bg-card">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
            {s.name}
            <span className="text-xs text-muted-foreground">{[...s.districts.values()].reduce((n, d) => n + d.markets.length, 0)} markets</span>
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

export default function Page() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: "Markets" }]} />
        <PageHeader title="Markets" description="APMC mandis grouped by state and district. Greyed-out markets haven't reported today." />
      </div>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <MarketList />
      </Suspense>
    </div>
  );
}
