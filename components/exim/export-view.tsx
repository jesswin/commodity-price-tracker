import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { countryName } from "@/lib/exim/names";
import { getMarkets, getPriceBenchmark, getTradeYears, getUsdInr, SOURCE_NAME, type HsInfo } from "@/lib/exim/queries";
import { CurrencyCode, Money } from "@/components/currency/money";
import { hsShortName } from "@/lib/exim/hs-visual";
import type { Locale } from "@/lib/i18n/config";
import type { ServerTranslator } from "@/lib/i18n/server";
import { SourceBadge } from "./source-badge";

/**
 * "Export view" card on a mandi commodity page: the top importing countries and the best price paid for
 * India's goods, next to today's mandi price converted to US$/kg.
 */
export async function ExportView({ hs, avgModal, t, locale }: { hs: HsInfo; avgModal: number | null; t: ServerTranslator; locale: Locale }) {
  const h = t.m.exim.hub;
  const { defaultYear: year } = await getTradeYears(hs.code);
  if (!year) return null;
  const [markets, bench, fx] = await Promise.all([getMarkets(hs.code, year), getPriceBenchmark(hs.code, year, 10), getUsdInr()]);
  if (!markets.length) return null;
  const top = markets.slice(0, 3);
  const best = bench.reduce<(typeof bench)[number] | null>((a, b) => (b.indiaUv !== null && (!a || b.indiaUv > a.indiaUv!) ? b : a), null);
  const mandiUsdKg = avgModal !== null && fx ? avgModal / 100 / fx.rate : null;
  const name = (iso3: string, iso2: string | null, fallback: string) => countryName(locale, iso2, fallback);

  return (
    <section aria-labelledby="export-view" className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="export-view" className="font-display text-xl font-semibold tracking-tight">{h.cardTitle}</h2>
        <span className="font-mono text-xs text-muted-foreground">HS {hs.code} · {hs.name ?? hsShortName(hs.description)}</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-1">
          <p className="text-xs text-muted-foreground">{t.f(h.topImporters, { year })} (<CurrencyCode />)</p>
          <ol className="mt-1 space-y-1 text-sm">
            {top.map((m, i) => (
              <li key={m.iso3} className="flex justify-between gap-2">
                <span><span className="mr-1 text-muted-foreground tabular-nums">{i + 1}.</span>{name(m.iso3, m.iso2, m.name)}</span>
                <Money usd={m.importsUsd} period={year} className="font-semibold" />
              </li>
            ))}
          </ol>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{h.bestPrice}</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">{best?.indiaUv ? <Money usd={best.indiaUv} period={year} style="unit" suffix="/kg" /> : "–"}</p>
          {best && <p className="text-xs text-muted-foreground">{name(best.iso3, best.iso2, best.name)} · CIF</p>}
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{h.mandiUsd}</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">{mandiUsdKg !== null ? <Money usd={mandiUsdKg} style="unit" suffix="/kg" /> : "–"}</p>
          {fx && <p className="text-xs text-muted-foreground">{t.f(h.cardHint, { rate: fx.rate.toFixed(2) })}</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SourceBadge text={t.f(t.m.exim.source, { period: year, source: SOURCE_NAME })} />
        <Link href={`/export/${hs.code}`} className="inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-sm font-medium hover:bg-accent">
          {h.see} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
