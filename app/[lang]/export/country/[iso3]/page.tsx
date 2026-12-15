import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Handshake } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { DetailSkeleton } from "@/components/detail/detail-skeleton";
import { ChangePct } from "@/components/exim/change-pct";
import { ComplianceList } from "@/components/exim/compliance-list";
import { ShowMore } from "@/components/exim/show-more";
import { SourceBadge } from "@/components/exim/source-badge";
import { Term } from "@/components/exim/term";
import { YearBars } from "@/components/exim/trade-charts";
import { formatDate, formatUSDShort } from "@/lib/format";
import { CurText, Money } from "@/components/currency/money";
import { getI18n, getLocale } from "@/lib/i18n/server";
import { matchCompliance } from "@/lib/exim/compliance-seed";
import { agreementsFor } from "@/lib/exim/fta";
import { countryName } from "@/lib/exim/names";
import { getComplianceRows, getCountry, getCountryProfile, SOURCE_NAME, TARIFF_SOURCE_NAME, type CountryProduct } from "@/lib/exim/queries";

type Props = PageProps<"/[lang]/export/country/[iso3]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { iso3 } = await params;
  const [info, t, locale] = await Promise.all([getCountry(iso3.toUpperCase()), getI18n(), getLocale()]);
  if (!info) return { title: t.m.exim.country.notFound, robots: { index: false } };
  const profile = await getCountryProfile(info.iso3);
  const usd = profile.trend.find((p) => p.year === profile.year)?.usd;
  const v = { country: countryName(locale, info.iso2, info.name), year: profile.year ?? "", usd: usd ? formatUSDShort(usd) : "–" };
  return {
    title: t.f(t.m.exim.country.metaTitle, v),
    description: t.f(t.m.exim.country.metaDescription, v),
    alternates: { canonical: `/export/country/${info.iso3}` },
    // Countries India barely trades with make thin pages: keep them out of the index.
    robots: profile.products.length ? undefined : { index: false },
  };
}

function Kpi({ label, children, title }: { label: React.ReactNode; children: React.ReactNode; title?: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold tracking-tight tabular-nums" title={title}>{children}</p>
    </div>
  );
}

function Section({ id, title, hint, badge, children }: { id: string; title: string; hint?: React.ReactNode; badge?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <div className="space-y-1">
        <h2 id={id} className="font-display text-xl font-semibold tracking-tight">{title}</h2>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
      {badge && <SourceBadge text={badge} />}
    </section>
  );
}

const TOP = 15;

function ProductRow({ p, iso3, extra, year }: { p: CountryProduct; iso3: string; extra: boolean; year: number }) {
  return (
                    <tr data-extra={extra || undefined} className="border-b last:border-0 hover:bg-accent/40">
                      <th scope="row" className="px-3 py-2.5 text-left font-medium">
                        <Link href={`/export/${p.code}?to=${iso3}#duty`} className="hover:underline">{p.name}</Link>
                        <span className="ml-2 font-mono text-xs text-muted-foreground tabular-nums">{p.code}</span>
                      </th>
                      <td className="px-3 py-2.5 text-right">
                        <Money usd={p.indiaUsd} period={year} />
                        <ChangePct now={p.indiaUsd} prev={p.prevUsd} className="ml-2 text-xs sm:hidden" />
                      </td>
                      <td className="hidden px-3 py-2.5 text-right sm:table-cell"><ChangePct now={p.indiaUsd} prev={p.prevUsd} /></td>
                      <td className="hidden px-3 py-2.5 text-right md:table-cell">
                        {p.marketUsd ? <Money usd={p.marketUsd} period={year} /> : "–"}
                      </td>
                      <td className="hidden px-3 py-2.5 text-right tabular-nums md:table-cell">{p.indiaSharePct !== null ? `${p.indiaSharePct.toFixed(1)}%` : "–"}</td>
                    </tr>
  );
}

async function CountryPage({ params }: Props) {
  const { iso3: raw } = await params;
  const iso3 = raw.toUpperCase();
  const [info, t, locale] = await Promise.all([getCountry(iso3), getI18n(), getLocale()]);
  if (!info) notFound();
  const [profile, compliance] = await Promise.all([getCountryProfile(iso3), getComplianceRows()]);
  const e = t.m.exim;
  const c = e.country;
  const name = countryName(locale, info.iso2, info.name);
  const { year, trend, products } = profile;
  const now = trend.find((p) => p.year === year)?.usd ?? 0;
  const prev = trend.find((p) => p.year === (year ?? 0) - 1)?.usd ?? null;
  const agreements = agreementsFor(iso3);
  // Every-shipment rows, plus everything specific to this country (whatever product it is for).
  const docs = matchCompliance(compliance.filter((r) => r.hsPrefix === "" || r.countryIso3 === iso3), "", iso3)
    .concat(compliance.filter((r) => r.countryIso3 === iso3 && r.hsPrefix !== ""))
    .filter((r, i, all) => all.findIndex((x) => x.docName === r.docName && x.countryIso3 === r.countryIso3) === i);
  const docsDate = compliance.reduce((d, r) => (r.updatedAt > d ? r.updatedAt : d), "");
  const withDuty = products.filter((p) => p.dutyAvg !== null);
  const badge = year ? t.f(e.source, { period: year, source: SOURCE_NAME }) : undefined;

  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: e.indexTitle, href: "/export" }, { name: e.countries.title, href: "/export/countries" }, { name }]} />
        <PageHeader title={t.f(c.title, { country: name })} description={t.f(c.description, { country: name })} />
      </div>

      {!year || !products.length ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t.f(c.noData, { country: name })}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label={<><CurText text={t.f(c.kpiExports, { year })} /> <Term id="fob" /></>} ><Money usd={now} period={year} /></Kpi>
            <Kpi label={t.f(c.kpiChange, { year: year - 1 })}><ChangePct now={now} prev={prev} /></Kpi>
            <Kpi label={c.kpiRank}>{profile.rank ? t.f(c.rankValue, { rank: profile.rank, count: profile.destinations }) : "–"}</Kpi>
            <Kpi label={c.kpiProducts}>{products.length}</Kpi>
          </div>

          <Section id="trend" title={t.f(c.trendTitle, { country: name })} hint={<CurText text={c.trendHint} />} badge={t.f(e.source, { period: trend.at(-1)?.year ?? year, source: SOURCE_NAME })}>
            <div className="rounded-2xl border bg-card p-4 sm:p-5"><YearBars points={trend} ariaLabel={t.f(c.trendAria, { country: name })} /></div>
          </Section>

          <Section id="products" title={c.productsTitle} hint={t.f(c.productsHint, { country: name, year })} badge={badge}>
            <ShowMore label={products.length > TOP ? t.f(c.showAll, { count: products.length }) : null} className="overflow-hidden rounded-2xl border bg-card">
              <table className="w-full text-sm">
                <thead className="border-b text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 text-left font-medium">{c.product}</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium"><CurText text={c.fromIndia} /></th>
                    <th scope="col" className="hidden px-3 py-2 text-right font-medium sm:table-cell">{t.f(e.countries.change, { year: year - 1 })}</th>
                    <th scope="col" className="hidden px-3 py-2 text-right font-medium md:table-cell"><CurText text={c.market} /></th>
                    <th scope="col" className="hidden px-3 py-2 text-right font-medium md:table-cell"><Term id="share" /></th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p, i) => <ProductRow key={p.code} p={p} iso3={iso3} extra={i >= TOP} year={year} />)}
                </tbody>
              </table>
            </ShowMore>
          </Section>
        </>
      )}

      <Section id="duty" title={c.dutyTitle} hint={<>{t.f(c.dutyHint, { country: name })} <Term id="mfn" /></>}
        badge={profile.dutyYear ? t.f(e.source, { period: profile.dutyYear, source: TARIFF_SOURCE_NAME }) : `${TARIFF_SOURCE_NAME} · ${e.noDataMap}`}>
        <aside className="flex gap-3 rounded-2xl border bg-card p-4">
          <Handshake className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <div className="space-y-1 text-sm">
            <p className="font-semibold">{c.agreements}</p>
            {agreements.length ? (
              <>
                <ul className="flex flex-wrap gap-1.5">
                  {agreements.map((a) => <li key={a.id} className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium">{a.name}</li>)}
                </ul>
                <p className="text-muted-foreground">{c.agreementsHint} <Term id="pref" /></p>
              </>
            ) : <p className="text-muted-foreground">{t.f(c.agreementsNone, { country: name })}</p>}
          </div>
        </aside>
        {withDuty.length ? (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {withDuty.map((p) => (
              <li key={p.code}>
                <Link href={`/export/${p.code}?to=${iso3}#duty`} className="flex items-baseline justify-between gap-3 rounded-xl border bg-card px-3 py-2.5 text-sm hover:bg-accent/40">
                  <span className="min-w-0 truncate">{p.name}</span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="font-semibold">{p.dutyAvg!.toFixed(1)}%</span>
                    {p.dutyMin !== p.dutyMax && <span className="ml-1 text-xs text-muted-foreground">({p.dutyMin!.toFixed(0)}–{p.dutyMax!.toFixed(0)}%)</span>}
                    <span className="ml-1 text-xs text-muted-foreground">{p.dutyYear}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">{t.f(c.dutyNone, { country: name })}</p>
        )}
      </Section>

      <Section id="docs" title={t.f(c.docsTitle, { country: name })} hint={t.f(e.compliance.hintCountry, { country: name })}
        badge={docsDate ? t.f(e.compliance.source, { date: formatDate(docsDate.slice(0, 10), locale) }) : undefined}>
        <ComplianceList rows={docs} countryName={name} t={t} />
      </Section>

      <p><Link href="/export/countries" className="text-sm font-medium underline underline-offset-4">{c.all}</Link></p>
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <CountryPage {...props} />
    </Suspense>
  );
}
