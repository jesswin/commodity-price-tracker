import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getI18n } from "@/lib/i18n/server";
import { getStatesIndex } from "@/lib/queries";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.statesPage.metaTitle, description: m.statesPage.metaDescription, alternates: { canonical: "/states" } };
}

async function StateGrid() {
  const [states, t] = await Promise.all([getStatesIndex(), getI18n()]);
  const { m } = t;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {states.map((s) => (
        <Link key={s.slug} href={`/prices/${s.slug}`} className="group">
          <Card size="sm" className="transition-colors group-hover:border-primary/50">
            <CardContent className="flex items-center justify-between gap-3">
              <span className="font-medium group-hover:text-primary">{t.state(s.name)}</span>
              <span className="text-right text-xs text-muted-foreground tabular-nums">
                {s.rows
                  ? t.f(m.statesPage.stats, { markets: t.p(m.common.marketsCount, s.markets), commodities: t.p(m.common.commoditiesCount, s.commodities) })
                  : m.statesPage.noData}
              </span>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}

export default async function Page() {
  const { m } = await getI18n();
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: m.nav.states }]} />
        <PageHeader title={m.nav.states} description={m.statesPage.description} />
      </div>
      <Suspense fallback={<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>}>
        <StateGrid />
      </Suspense>
    </div>
  );
}
