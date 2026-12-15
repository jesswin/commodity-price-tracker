import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProduceImage } from "@/components/price/produce-image";
import { Skeleton } from "@/components/ui/skeleton";
import { formatUSDShort } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { getCommodityGroups, getKpis } from "@/lib/queries";
import { getCountryIndex, getHsIndex } from "@/lib/exim/queries";
import { hsImage } from "@/lib/exim/hs-visual";
import { pictureName } from "@/lib/produce";
import { HomeStatus, HomeStatusSkeleton } from "./home-status";

/** Up to four pictures fanned out, like a hand of cards. Decorative. */
function PictureFan({ pictures }: { pictures: string[] }) {
  return (
    <div className="flex -space-x-3" aria-hidden>
      {pictures.slice(0, 4).map((p, i) => (
        <span key={p} className="flex size-12 items-center justify-center rounded-2xl border-2 border-card bg-muted shadow-sm sm:size-14"
          style={{ transform: `rotate(${(i - 1.5) * 5}deg)` }}>
          <ProduceImage slug={p} size={64} className="size-[70%]" />
        </span>
      ))}
    </div>
  );
}

function EntryCard({ pictures, title, text, cta, href, secondary }: {
  pictures: string[]; title: string; text: string; cta: string; href: string; secondary?: { label: string; href: string };
}) {
  return (
    <div className="flex flex-col gap-4 rounded-3xl border bg-card p-5 sm:p-6">
      <PictureFan pictures={pictures} />
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href={href} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-foreground px-4 text-sm font-semibold text-background transition-opacity hover:opacity-90">
          {cta}<ArrowRight className="size-4" aria-hidden />
        </Link>
        {secondary && (
          <Link href={secondary.href} className="text-sm font-medium underline-offset-4 hover:underline">{secondary.label}</Link>
        )}
      </div>
    </div>
  );
}

async function EntryCards() {
  const [t, kpis, crops, hs, countries] = await Promise.all([
    getI18n(), getKpis(), getCommodityGroups({}), getHsIndex().catch(() => []), getCountryIndex().catch(() => ({ year: null, countries: [] })),
  ]);
  const h = t.m.exim.home;
  const cropPics = [...new Set([...crops].sort((a, b) => b.markets - a.markets).map((c) => pictureName(c.slug, c.category)))];
  const exportPics = [...new Set([...hs].sort((a, b) => (b.indiaExportsUsd ?? 0) - (a.indiaExportsUsd ?? 0)).map((p) => hsImage(p.code)))];
  const exportUsd = countries.countries.reduce((s, c) => s + c.usd, 0);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <EntryCard pictures={cropPics} title={h.mandiTitle} href="#crops-heading" cta={h.mandiCta}
        text={kpis.date ? t.f(h.mandiText, { markets: t.p(t.m.common.marketsCount, kpis.markets), crops: kpis.commodities, date: t.date(kpis.date) }) : t.m.site.description} />
      <EntryCard pictures={[...exportPics.slice(0, 3), "globe"]} title={h.exportTitle} href="/export" cta={h.exportCta}
        secondary={{ label: h.buyersCta, href: "/export/countries" }}
        text={countries.year ? t.f(h.exportText, { year: countries.year, usd: formatUSDShort(exportUsd), count: countries.countries.length }) : t.m.exim.indexDescription} />
    </div>
  );
}

/** Page opener: what the site covers (mandis at home, markets abroad), with a way into each. */
export async function HomeHero() {
  const { m } = await getI18n();
  return (
    <section className="space-y-6 border-b pb-8">
      <div className="space-y-3">
        <Suspense fallback={<HomeStatusSkeleton />}><HomeStatus /></Suspense>
        <h1 className="max-w-3xl font-display text-4xl leading-[1.1] font-bold tracking-tight text-balance sm:text-5xl">{m.exim.home.title}</h1>
        <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">{m.exim.home.description}</p>
      </div>
      <Suspense fallback={<div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-56 rounded-3xl" /><Skeleton className="h-56 rounded-3xl" /></div>}>
        <EntryCards />
      </Suspense>
    </section>
  );
}
