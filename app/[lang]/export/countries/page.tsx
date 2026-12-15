import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { DetailSkeleton } from "@/components/detail/detail-skeleton";
import { CountryBrowser } from "@/components/exim/country-browser";
import { SourceBadge } from "@/components/exim/source-badge";
import { getI18n, getLocale } from "@/lib/i18n/server";
import { countryName } from "@/lib/exim/names";
import { getCountryIndex, SOURCE_NAME } from "@/lib/exim/queries";

export async function generateMetadata(): Promise<Metadata> {
  const [{ m, f }, { year, countries }] = await Promise.all([getI18n(), getCountryIndex()]);
  return {
    title: f(m.exim.countries.metaTitle, { year: year ?? "" }),
    description: f(m.exim.countries.metaDescription, { year: year ?? "", count: countries.length }),
    alternates: { canonical: "/export/countries" },
  };
}

async function Countries() {
  const [t, locale, { year, countries }] = await Promise.all([getI18n(), getLocale(), getCountryIndex()]);
  const c = t.m.exim.countries;
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ name: t.m.exim.indexTitle, href: "/export" }, { name: c.title }]} />
        <PageHeader emoji="ship" title={c.title} description={c.description} />
      </div>
      {year && countries.length ? (
        <>
          <CountryBrowser year={year} items={countries.map((x) => ({
            iso3: x.iso3, name: countryName(locale, x.iso2, x.name), englishName: x.name, usd: x.usd, prevUsd: x.prevUsd, products: x.products,
          }))} />
          <SourceBadge text={t.f(t.m.exim.source, { period: year, source: SOURCE_NAME })} />
        </>
      ) : (
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">{c.empty}</p>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Countries />
    </Suspense>
  );
}
