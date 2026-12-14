import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber } from "@/lib/format";
import { getStatesIndex } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Mandi Prices by State",
  description: "Pick a state to see today's APMC mandi prices for every commodity and market.",
  alternates: { canonical: "/states" },
};

async function StateGrid() {
  const states = await getStatesIndex();
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {states.map((s) => (
        <Link key={s.slug} href={`/prices/${s.slug}`} className="group">
          <Card size="sm" className="transition-colors group-hover:border-primary/50">
            <CardContent className="flex items-center justify-between gap-3">
              <span className="font-medium group-hover:text-primary">{s.name}</span>
              <span className="text-right text-xs text-muted-foreground tabular-nums">
                {s.rows ? `${formatNumber(s.markets)} markets · ${formatNumber(s.commodities)} commodities` : "No data today"}
              </span>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}

export default function Page() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: "States" }]} />
        <PageHeader title="States" description="Mandi prices reported today, by state." />
      </div>
      <Suspense fallback={<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>}>
        <StateGrid />
      </Suspense>
    </div>
  );
}
