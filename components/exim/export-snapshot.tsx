import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProduceTile } from "@/components/price/produce-image";
import { SourceBadge } from "@/components/exim/source-badge";
import { formatUSD, formatUSDShort } from "@/lib/format";
import { getI18n, getLocale } from "@/lib/i18n/server";
import { hsImage } from "@/lib/exim/hs-visual";
import { countryName } from "@/lib/exim/names";
import { getCountryIndex, getHsIndex, SOURCE_NAME } from "@/lib/exim/queries";

/** Home page: India's biggest farm exports and its biggest buyers, each a way into the Export pages. */
export async function ExportSnapshot() {
  const [t, locale, hs, { year, countries }] = await Promise.all([getI18n(), getLocale(), getHsIndex(), getCountryIndex()]);
  const h = t.m.exim.home;
  const products = hs.filter((p) => p.indiaExportsUsd).sort((a, b) => b.indiaExportsUsd! - a.indiaExportsUsd!).slice(0, 6);
  const buyers = countries.slice(0, 8);
  if (!products.length || !year) return null;
  const productYear = Math.max(...products.map((p) => p.year ?? 0));
  const top = buyers[0]?.usd ?? 1;
  const heading = (id: string, title: string, hint: string, href: string) => (
    <div className="flex items-end justify-between gap-3">
      <div>
        <h2 id={id} className="font-display text-xl font-semibold tracking-tight">{title}</h2>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium hover:underline">{h.seeAll}<ArrowRight className="size-3.5" aria-hidden /></Link>
    </div>
  );
  return (
    <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
      <section aria-labelledby="top-exports" className="space-y-3">
        {heading("top-exports", t.f(h.topProducts, { year: productYear }), h.topProductsHint, "/export")}
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {products.map((p) => {
            const share = p.worldImportsUsd ? (p.indiaExportsUsd! / p.worldImportsUsd) * 100 : null;
            return (
              <li key={p.code}>
                <Link href={`/export/${p.code}`} prefetch={false}
                  className="flex h-full items-center gap-3 rounded-2xl border bg-card p-2.5 pr-4 transition-all hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-sm">
                  <ProduceTile slug={hsImage(p.code)} className="size-14" />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 leading-snug font-semibold">{p.name ?? p.description}</span>
                    {share !== null && (
                      <span className="block text-xs text-muted-foreground">{t.f(h.shareOfWorld, { share: `${share >= 10 ? share.toFixed(0) : share.toFixed(1)}%` })}</span>
                    )}
                  </span>
                  <span className="shrink-0 font-display text-lg font-semibold tabular-nums" title={formatUSD(p.indiaExportsUsd!)}>{formatUSDShort(p.indiaExportsUsd!)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-labelledby="top-buyers" className="space-y-3">
        {heading("top-buyers", t.f(h.topBuyers, { year }), h.topBuyersHint, "/export/countries")}
        <ol className="space-y-1 rounded-2xl border bg-card p-2">
          {buyers.map((c, i) => (
            <li key={c.iso3}>
              <Link href={`/export/country/${c.iso3}`} prefetch={false} className="block rounded-xl px-3 py-2 hover:bg-accent/60">
                <span className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate"><span className="mr-2 text-muted-foreground tabular-nums">{i + 1}</span><span className="font-medium">{countryName(locale, c.iso2, c.name)}</span></span>
                  <span className="shrink-0 font-semibold tabular-nums" title={formatUSD(c.usd)}>{formatUSDShort(c.usd)}</span>
                </span>
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(3, (c.usd / top) * 100)}%` }} />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
      <SourceBadge className="lg:col-span-2" text={t.f(t.m.exim.source, { period: year, source: SOURCE_NAME })} />
    </div>
  );
}
