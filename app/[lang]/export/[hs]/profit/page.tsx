import type { Metadata } from "next";
import { hsShortName } from "@/lib/exim/hs-visual";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { DetailSkeleton } from "@/components/detail/detail-skeleton";
import { HubTabs } from "@/components/exim/hub-tabs";
import { ProfitCalculator, type Destination } from "@/components/exim/profit-calculator";
import { SourceBadge } from "@/components/exim/source-badge";
import { mandiFor } from "@/lib/exim/hs-seed";
import { countryName } from "@/lib/exim/names";
import { PROFIT_PARAMS as P } from "@/lib/exim/profit";
import {
  FX_SOURCE_NAME, getDutySummaries, getHs, getMandiReference, getMarkets, getPriceBenchmark, getTradeYears, getUsdInr,
  SOURCE_NAME, TARIFF_SOURCE_NAME,
} from "@/lib/exim/queries";
import { formatPrice } from "@/lib/format";
import { getI18n, getLocale } from "@/lib/i18n/server";

type Props = PageProps<"/[lang]/export/[hs]/profit">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { hs } = await params;
  const [info, t] = await Promise.all([getHs(hs), getI18n()]);
  if (!info) return { title: t.m.exim.notFound, robots: { index: false } };
  return {
    title: t.f(t.m.exim.profit.metaTitle, { name: info.name ?? hsShortName(info.description), code: info.code }),
    description: t.m.exim.profit.hint,
    alternates: { canonical: `/export/${info.code}/profit` },
  };
}

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const numOk = (v: string) => (v !== "" && Number(v) >= 0 ? v : "");

async function Profit({ params, searchParams }: Props) {
  const { hs } = await params;
  const [info, t, locale] = await Promise.all([getHs(hs), getI18n(), getLocale()]);
  if (!info) notFound();
  const e = t.m.exim;
  const name = info.name ?? hsShortName(info.description);
  const { defaultYear: year } = await getTradeYears(hs);
  const [mandi, fx, markets, bench, duties] = await Promise.all([
    getMandiReference(mandiFor(hs)), getUsdInr(),
    year ? getMarkets(hs, year) : Promise.resolve([]), year ? getPriceBenchmark(hs, year, 200) : Promise.resolve([]),
    getDutySummaries(hs),
  ]);

  const benchBy = new Map(bench.map((b) => [b.iso3, b]));
  const destinations: Destination[] = markets.slice(0, 40).map((m) => {
    const b = benchBy.get(m.iso3);
    const d = duties[m.iso3];
    const sale = b?.indiaUv ?? m.unitValue;
    return {
      iso3: m.iso3, name: countryName(locale, m.iso2, m.name),
      sale: sale ?? null, saleBasis: b?.indiaUv ? "india" : m.unitValue ? "avg" : null,
      // For a product group the 6-digit rates differ; the highest MFN rate is the safe assumption.
      duty: d?.mfnMax ?? null, dutyBasis: d?.mfnMax != null ? "mfn" : null, dutyYear: d?.year ?? null,
    };
  });

  const sp = await searchParams;
  const to = destinations.some((d) => d.iso3 === str(sp[P.to])) ? str(sp[P.to]) : (destinations.find((d) => d.sale !== null)?.iso3 ?? destinations[0]?.iso3 ?? "");
  const dest = destinations.find((d) => d.iso3 === to);
  const initial = {
    buy: numOk(str(sp[P.buy])) || (mandi ? String(Math.round(mandi.avgModal)) : ""),
    processing: numOk(str(sp[P.processing])) || "0",
    freight: numOk(str(sp[P.freight])) || "0",
    to,
    duty: numOk(str(sp[P.duty])) || (dest?.duty != null ? String(dest.duty) : "0"),
    ddp: str(sp[P.ddp]) === "1",
    sale: numOk(str(sp[P.sale])) || (dest?.sale != null ? dest.sale.toFixed(2) : ""),
  };
  const mandiHint = mandi ? t.f(e.profit.buyHint, {
    commodity: t.commodity(mandi.name), date: t.date(mandi.date), markets: t.p(t.m.common.marketsCount, mandi.markets),
  }) + ` (${formatPrice(mandi.avgModal)}/quintal)` : null;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: e.indexTitle, href: "/export" }, { name, href: `/export/${info.code}` }, { name: e.profit.title }]} />
        <PageHeader produce={info.agmarknetCommodity ? { slug: info.agmarknetCommodity, category: "" } : undefined}
          title={`${e.profit.title}: ${name}`} description={e.profit.hint} />
        <HubTabs active="profit" mandiSlug={info.agmarknetCommodity} hs={info.code} t={t} />
      </div>
      {destinations.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">{e.empty}</p>
      ) : (
        <ProfitCalculator initial={initial} destinations={destinations} usdInr={fx?.rate ?? null} fxDate={fx?.date ?? null} year={year} mandiHint={mandiHint} />
      )}
      <div className="flex flex-wrap gap-2">
        <SourceBadge text={t.f(e.source, { period: year ?? "–", source: SOURCE_NAME })} />
        <SourceBadge text={dest?.dutyYear ? t.f(e.source, { period: dest.dutyYear, source: TARIFF_SOURCE_NAME }) : `${TARIFF_SOURCE_NAME} · ${e.noDataMap}`} />
        <SourceBadge text={t.f(e.source, { period: fx ? t.date(fx.date) : "–", source: FX_SOURCE_NAME })} />
        {mandi && <SourceBadge text={t.f(e.source, { period: t.date(mandi.date), source: "AGMARKNET" })} />}
      </div>
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Profit {...props} />
    </Suspense>
  );
}
