import type { Metadata } from "next";
import { hsShortName } from "@/lib/exim/hs-visual";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { DetailSkeleton } from "@/components/detail/detail-skeleton";
import { ChangePct } from "@/components/exim/change-pct";
import { HubTabs } from "@/components/exim/hub-tabs";
import { SourceBadge } from "@/components/exim/source-badge";
import { Term } from "@/components/exim/term";
import { FaqSection } from "@/components/seo/faq";
import { formatUSDShort, formatUsdPerKg } from "@/lib/format";
import { CurText, Money } from "@/components/currency/money";
import { getI18n, getLocale } from "@/lib/i18n/server";
import { intlTag, type Locale } from "@/lib/i18n/config";
import { matchCompliance } from "@/lib/exim/compliance-seed";
import { countryName } from "@/lib/exim/names";
import { getComplianceRows, getHs, getIndiaBuyers, SOURCE_NAME, type IndiaBuyer } from "@/lib/exim/queries";

/**
 * SEO page: "Who imports <product> from India?". Built from India's own export data (FOB), so it
 * answers the question as searched; the Market Finder covers the importers' side.
 */

type Props = PageProps<"/[lang]/export/[hs]/importers">;

const list = (locale: Locale, items: string[]) => new Intl.ListFormat(intlTag(locale), { type: "conjunction" }).format(items);
const pct = (v: number) => `${v >= 10 ? v.toFixed(0) : v.toFixed(1)}%`;

function summary(buyers: IndiaBuyer[], totalUsd: number | null, locale: Locale) {
  const named = buyers.map((b) => ({ ...b, local: countryName(locale, b.iso2, b.name) }));
  const total = totalUsd || named.reduce((s, b) => s + b.usd, 0);
  const top = named.slice(0, 3);
  return { named, total, top, topShare: total ? (top.reduce((s, b) => s + b.usd, 0) / total) * 100 : 0 };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { hs } = await params;
  const [info, t, locale] = await Promise.all([getHs(hs), getI18n(), getLocale()]);
  if (!info) return { title: t.m.exim.notFound, robots: { index: false } };
  const { year, buyers, totalUsd } = await getIndiaBuyers(hs);
  const product = info.name ?? hsShortName(info.description);
  const s = summary(buyers, totalUsd, locale);
  const v = { product, year: year ?? "", usd: formatUSDShort(s.total), top: list(locale, s.top.map((b) => b.local)) };
  return {
    title: t.f(t.m.exim.importers.metaTitle, v),
    description: t.f(t.m.exim.importers.metaDescription, v),
    alternates: { canonical: `/export/${info.code}/importers` },
    robots: buyers.length ? undefined : { index: false },
  };
}

async function Importers({ params }: Props) {
  const { hs } = await params;
  const [info, t, locale] = await Promise.all([getHs(hs), getI18n(), getLocale()]);
  if (!info) notFound();
  const [{ year, buyers, totalUsd }, compliance] = await Promise.all([getIndiaBuyers(hs), getComplianceRows()]);
  const e = t.m.exim;
  const im = e.importers;
  const product = info.name ?? hsShortName(info.description);
  const header = (
    <div className="space-y-3">
      <Breadcrumbs items={[{ name: e.indexTitle, href: "/export" }, { name: product, href: `/export/${info.code}` }, { name: t.f(im.title, { product }) }]} />
      <PageHeader produce={info.agmarknetCommodity ? { slug: info.agmarknetCommodity, category: "" } : undefined} title={t.f(im.title, { product })} />
      <HubTabs active="export" mandiSlug={info.agmarknetCommodity} hs={info.code} t={t} />
    </div>
  );
  if (!year || !buyers.length) {
    return (
      <div className="space-y-8">
        {header}
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">{im.empty}</p>
      </div>
    );
  }

  const s = summary(buyers, totalUsd, locale);
  const first = s.named[0];
  const priced = s.named.slice(0, 10).filter((b) => b.unitValue !== null);
  const kg = s.named.reduce((a, b) => a + (b.kg ?? 0), 0);
  const avgPrice = kg > 0 ? s.named.reduce((a, b) => a + (b.kg ? b.usd : 0), 0) / kg : null;
  const docs = matchCompliance(compliance, info.code, null).map((r) => r.docName);
  const faqs = [
    { q: t.f(im.faq1q, { product }), a: t.f(im.faq1a, { product, country: first.local, usd: formatUSDShort(first.usd), year, share: pct((first.usd / s.total) * 100) }) },
    { q: t.f(im.faq2q, { product }), a: t.f(im.faq2a, { product, usd: formatUSDShort(s.total), year, count: s.named.length }) },
    ...(avgPrice && priced.length >= 2 ? [{
      q: t.f(im.faq3q, { product }),
      a: t.f(im.faq3a, {
        price: formatUsdPerKg(avgPrice), year,
        low: formatUsdPerKg(Math.min(...priced.map((b) => b.unitValue!))), high: formatUsdPerKg(Math.max(...priced.map((b) => b.unitValue!))),
      }),
    }] : []),
    ...(docs.length ? [{ q: t.f(im.faq4q, { product }), a: t.f(im.faq4a, { docs: list(locale, docs.slice(0, 8)) }) }] : []),
  ];

  return (
    <div className="space-y-10">
      {header}
      <p className="max-w-3xl text-base leading-relaxed">
        {t.f(im.intro, {
          year, usd: formatUSDShort(s.total), product, code: info.code, count: s.named.length,
          top: list(locale, s.top.map((b) => b.local)), share: pct(s.topShare),
        })}
      </p>

      <section aria-label={t.f(im.title, { product })} className="space-y-3">
        <div className="overflow-hidden rounded-2xl border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="w-12 px-3 py-2 text-left font-medium">{im.rank}</th>
                <th scope="col" className="px-3 py-2 text-left font-medium">{e.countries.country}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium"><CurText text={im.value} /> <Term id="fob" /></th>
                <th scope="col" className="hidden px-3 py-2 text-right font-medium sm:table-cell">{im.share}</th>
                <th scope="col" className="hidden px-3 py-2 text-right font-medium md:table-cell">{t.f(e.countries.change, { year: year - 1 })}</th>
                <th scope="col" className="hidden px-3 py-2 text-right font-medium lg:table-cell">{im.price}</th>
              </tr>
            </thead>
            <tbody>
              {s.named.map((b, i) => (
                <tr key={b.iso3} className="border-b last:border-0 hover:bg-accent/40">
                  <td className="px-3 py-2.5 text-muted-foreground tabular-nums">{i + 1}</td>
                  <th scope="row" className="px-3 py-2.5 text-left font-medium">
                    <Link href={`/export/country/${b.iso3}`} className="hover:underline">{b.local}</Link>
                  </th>
                  <td className="px-3 py-2.5 text-right"><Money usd={b.usd} period={year} /></td>
                  <td className="hidden px-3 py-2.5 text-right tabular-nums sm:table-cell">{pct((b.usd / s.total) * 100)}</td>
                  <td className="hidden px-3 py-2.5 text-right md:table-cell"><ChangePct now={b.usd} prev={b.prevUsd} /></td>
                  <td className="hidden px-3 py-2.5 text-right tabular-nums lg:table-cell">{b.unitValue !== null ? <Money usd={b.unitValue} period={year} style="unit" suffix="/kg" /> : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SourceBadge text={t.f(e.source, { period: year, source: SOURCE_NAME })} />
      </section>

      <FaqSection items={faqs} />

      <p className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium">
        <Link href={`/export/${info.code}`} className="underline underline-offset-4">{e.hub.see}</Link>
        <Link href="/export/countries" className="underline underline-offset-4">{e.countries.browse}</Link>
      </p>
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Importers {...props} />
    </Suspense>
  );
}
