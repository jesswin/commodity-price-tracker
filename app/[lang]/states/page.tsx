import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { ArrowRight } from "lucide-react";
import { ProduceTile } from "@/components/price/produce-image";
import { produceImage } from "@/lib/produce";
import { Skeleton } from "@/components/ui/skeleton";
import { getI18n } from "@/lib/i18n/server";
import { getStatesIndex, getStateTopCrops } from "@/lib/queries";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getI18n();
  return { title: m.statesPage.metaTitle, description: m.statesPage.metaDescription, alternates: { canonical: "/states" } };
}

// Card colours cycle through the market-stall palette; picked from the name so a state keeps its colour.
const CARD_TINTS = [
  "from-lime-100 to-lime-50 dark:from-lime-300/15 dark:to-transparent",
  "from-amber-100 to-amber-50 dark:from-amber-300/15 dark:to-transparent",
  "from-rose-100 to-rose-50 dark:from-rose-300/15 dark:to-transparent",
  "from-sky-100 to-sky-50 dark:from-sky-300/15 dark:to-transparent",
  "from-orange-100 to-orange-50 dark:from-orange-300/15 dark:to-transparent",
  "from-violet-100 to-violet-50 dark:from-violet-300/15 dark:to-transparent",
];
const tintFor = (slug: string) => CARD_TINTS[[...slug].reduce((n, c) => n + c.charCodeAt(0), 0) % CARD_TINTS.length];

async function StateGrid() {
  const [states, crops, t] = await Promise.all([getStatesIndex(), getStateTopCrops(8), getI18n()]);
  const { m } = t;
  const collator = new Intl.Collator(t.locale);
  const named = states.map((s) => ({ ...s, name: t.state(s.name) })).sort((a, b) => collator.compare(a.name, b.name));
  const live = named.filter((s) => s.rows);
  const quiet = named.filter((s) => !s.rows);
  return (
    <div className="space-y-8">
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {live.map((s) => (
          <li key={s.slug}>
            <Link href={`/prices/${s.slug}`} prefetch={false}
              className={`group flex h-full flex-col gap-4 rounded-3xl border bg-gradient-to-br p-5 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/5 ${tintFor(s.slug)}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-display text-2xl font-bold tracking-tight">{s.name}</h2>
                  <p className="text-sm text-muted-foreground">
                    {t.f(m.statesPage.stats, { markets: t.p(m.common.marketsCount, s.markets), commodities: t.p(m.common.commoditiesCount, s.commodities) })}
                  </p>
                </div>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card/80 transition-transform group-hover:translate-x-1">
                  <ArrowRight className="size-4" aria-hidden />
                </span>
              </div>
              <div className="mt-auto flex -space-x-3">
                {/* Different crops can share a picture (banana, banana - green); show each picture once. */}
                {[...new Map((crops[s.slug] ?? []).map((c) => [produceImage(c.slug, c.category), c])).values()].slice(0, 4).map((c) => (
                  <ProduceTile key={c.slug} slug={c.slug} category={c.category} className="size-12 rounded-full ring-4 ring-card/90" />
                ))}
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {quiet.length > 0 && (
        <section aria-labelledby="quiet" className="space-y-2">
          <h2 id="quiet" className="text-sm font-semibold text-muted-foreground">{m.statesPage.noData}</h2>
          <ul className="flex flex-wrap gap-2">
            {quiet.map((s) => (
              <li key={s.slug}>
                <Link href={`/prices/${s.slug}`} prefetch={false} className="inline-flex h-9 items-center rounded-full border bg-card px-4 text-sm text-muted-foreground hover:text-foreground">
                  {s.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default async function Page() {
  const { m } = await getI18n();
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: m.nav.states }]} />
        <PageHeader emoji="sheaf-of-rice" title={m.nav.states} description={m.statesPage.description} />
      </div>
      <Suspense fallback={<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 9 }, (_, i) => <Skeleton key={i} className="h-40 rounded-3xl" />)}</div>}>
        <StateGrid />
      </Suspense>
    </div>
  );
}
