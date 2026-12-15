import type { Metadata } from "next";
import { hsShortName } from "@/lib/exim/hs-visual";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, TrendingDown, Users } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { PageHeader } from "@/components/layout/page-header";
import { DetailSkeleton } from "@/components/detail/detail-skeleton";
import { AlertSignup } from "@/components/exim/alert-signup";
import { BenchmarkTable } from "@/components/exim/benchmark-table";
import { ComplianceList } from "@/components/exim/compliance-list";
import { DutyCheck } from "@/components/exim/duty-check";
import { HubTabs } from "@/components/exim/hub-tabs";
import { MarketFinder } from "@/components/exim/market-finder";
import { SourceBadge } from "@/components/exim/source-badge";
import { Term } from "@/components/exim/term";
import { MonthlyBars, PriceTrendChart } from "@/components/exim/trade-charts";
import { formatDate } from "@/lib/format";
import { CurText, CurrencyCode, Money } from "@/components/currency/money";
import { alertsAvailable } from "@/lib/email";
import { matchCompliance } from "@/lib/exim/compliance-seed";
import { getI18n, getLocale } from "@/lib/i18n/server";
import { countryName } from "@/lib/exim/names";
import {
  getComplianceRows, getDutyCountries, getDutyDetail, getDutySummaries, getHs, getHsChildren, getIndiaMonthly, getMarkets, getPriceBenchmark, getPriceTrend,
  getTradeYears, SOURCE_NAME, TARIFF_SOURCE_NAME,
} from "@/lib/exim/queries";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[lang]/export/[hs]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { hs } = await params;
  const [info, years, t] = await Promise.all([getHs(hs), getTradeYears(hs), getI18n()]);
  if (!info) return { title: t.m.exim.notFound, robots: { index: false } };
  const v = { name: info.name ?? hsShortName(info.description), code: info.code, year: years.defaultYear ?? "" };
  return {
    title: t.f(t.m.exim.metaTitle, v),
    description: t.f(t.m.exim.metaDescription, v),
    alternates: { canonical: `/export/${info.code}` },
  };
}

function Section({ id, title, hint, badge, children }: { id: string; title: string; hint?: React.ReactNode; badge: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <div className="space-y-1">
        <h2 id={id} className="font-display text-xl font-semibold tracking-tight">{title}</h2>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
      <SourceBadge text={badge} />
    </section>
  );
}

function Kpi({ label, value, title, children }: { label: React.ReactNode; value: React.ReactNode; title?: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold tracking-tight tabular-nums" title={title}>{value}</p>
      {children}
    </div>
  );
}

async function ExportProduct({ params, searchParams }: Props) {
  const { hs } = await params;
  const [info, t, locale] = await Promise.all([getHs(hs), getI18n(), getLocale()]);
  if (!info) notFound();
  const e = t.m.exim;
  const name = info.name ?? hsShortName(info.description);
  const { years, defaultYear } = await getTradeYears(hs);
  const sp = await searchParams;
  const asked = Number(Array.isArray(sp.year) ? sp.year[0] : sp.year);
  const year = years.includes(asked) ? asked : defaultYear;

  const [children, parent] = await Promise.all([
    info.level === 4 ? getHsChildren(hs) : Promise.resolve([]),
    info.parentCode && info.level === 6 ? getHs(info.parentCode) : Promise.resolve(null),
  ]);

  const header = (
    <div className="space-y-3">
      <Breadcrumbs items={[{ name: e.indexTitle, href: "/export" }, ...(parent ? [{ name: parent.name ?? parent.code, href: `/export/${parent.code}` }] : []), { name }]} />
      <PageHeader produce={info.agmarknetCommodity ? { slug: info.agmarknetCommodity, category: "" } : undefined} title={name} description={info.description} />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-md bg-muted px-2 py-1 font-mono text-xs tabular-nums">
          <Term id="hs">{t.f(e.hsCode, { code: info.code })}</Term>
        </span>
      </div>
      <HubTabs active="export" mandiSlug={info.agmarknetCommodity} hs={info.code} t={t} />
      <Link href={`/export/${info.code}/importers`} className="inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">
        <Users className="size-4" aria-hidden />{t.f(e.importers.link, { product: name })}<ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </div>
  );

  if (!year) {
    return (
      <div className="space-y-8">
        {header}
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">{e.empty}</p>
      </div>
    );
  }

  const [markets, bench, trend, monthly, duties, dutyCountries, compliance] = await Promise.all([
    getMarkets(hs, year), getPriceBenchmark(hs, year), getPriceTrend(hs), getIndiaMonthly(hs), getDutySummaries(hs), getDutyCountries(hs),
    getComplianceRows(),
  ]);
  const local = (iso3: string, iso2: string | null, fallback: string) => (iso3 === "WLD" ? fallback : countryName(locale, iso2, fallback));
  const rows = markets.map((r) => ({
    ...r, name: local(r.iso3, r.iso2, r.name),
    topSupplier: r.topSupplier ? { ...r.topSupplier, name: r.topSupplier.iso3 === "IND" ? t.m.common.india : r.topSupplier.name } : null,
    duty: duties[r.iso3]?.mfnMax != null ? { min: duties[r.iso3].mfnMin!, max: duties[r.iso3].mfnMax! } : null,
  }));
  // Destinations: every country with tariff data plus every importing market (those without WITS rates
  // get the "no tariff data" fallback, but still their documents and alerts).
  const dutyOptions = [...new Map([
    ...dutyCountries.map((c) => [c.iso3, { iso3: c.iso3, name: local(c.iso3, c.iso2, c.name) }] as const),
    ...rows.filter((r) => r.iso3 !== "WLD").map((r) => [r.iso3, { iso3: r.iso3, name: r.name }] as const),
  ]).values()].sort((a, b) => a.name.localeCompare(b.name, locale));
  // Duty Check destination: ?to=ISO3, else the biggest market that has tariff data.
  const askedTo = typeof sp.to === "string" ? sp.to.toUpperCase() : null;
  const to = askedTo && dutyOptions.some((c) => c.iso3 === askedTo) ? askedTo : (rows.find((r) => duties[r.iso3])?.iso3 ?? null);
  const dutyLines = to ? await getDutyDetail(hs, to) : [];
  const dutyYear = Math.max(0, ...dutyLines.flatMap((l) => [l.mfn?.year ?? 0, l.india?.year ?? 0]));
  const toName = dutyOptions.find((c) => c.iso3 === to)?.name ?? "";
  const docs = matchCompliance(compliance, info.code, to);
  const docsDate = compliance.reduce((d, r) => (r.updatedAt > d ? r.updatedAt : d), "");
  const iso2Of = new Map(markets.map((m) => [m.iso3, m.iso2]));
  const benchRows = bench.map((b) => ({
    ...b, localName: local(b.iso3, b.iso2, b.name),
    competitorName: b.competitor ? local(b.competitor.iso3, iso2Of.get(b.competitor.iso3) ?? null, b.competitor.name) : null,
  }));

  const worldTotal = rows.reduce((s, r) => s + r.importsUsd, 0);
  const trendYear = trend.find((p) => p.year === year);
  const indiaYear = trendYear?.indiaUsd ?? null;
  // Big markets (top 20 by size) where India's share fell by ≥1 point over five years.
  const losing = rows.slice(0, 20)
    .filter((r) => r.indiaSharePct !== null && r.indiaSharePrevPct !== null && r.indiaSharePrevPct - r.indiaSharePct >= 1)
    .sort((a, b) => (b.indiaSharePrevPct! - b.indiaSharePct!) - (a.indiaSharePrevPct! - a.indiaSharePct!))
    .slice(0, 4);
  const badge = (period: string | number) => t.f(e.source, { period, source: SOURCE_NAME });
  const lastMonth = monthly.at(-1)?.period;

  return (
    <div className="space-y-10">
      {header}

      <nav aria-label={e.year} className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs text-muted-foreground">{e.year}</span>
        {[...years].sort((a, b) => a - b).map((y) => (
          <Link key={y} href={y === defaultYear ? `/export/${hs}` : `/export/${hs}?year=${y}`} scroll={false}
            aria-current={y === year ? "page" : undefined}
            className={cn("h-8 rounded-lg border px-2.5 text-xs leading-8 font-medium tabular-nums",
              y === year ? "border-foreground bg-foreground text-background" : "bg-card text-muted-foreground hover:bg-accent")}>
            {y}
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label={<>{t.f(e.kpiWorld, { year })} (<CurrencyCode />)</>} value={<Money usd={worldTotal} period={year} />} />
        <Kpi label={<>{t.f(e.kpiIndia, { year })} (<CurrencyCode />, <Term id="fob" />)</>} value={indiaYear ? <Money usd={indiaYear} period={year} /> : "–"} />
        <Kpi label={e.kpiMarkets} value={String(rows.length)} />
        <Kpi label={<>{e.kpiIndiaPrice} (<Term id="fob" />)</>} value={trendYear?.indiaFob ? <Money usd={trendYear.indiaFob} period={year} style="unit" suffix="/kg" /> : "–"} />
      </div>

      {losing.length > 0 && (
        <aside aria-labelledby="losing" className="rounded-2xl border border-down/30 bg-down/5 p-4 sm:p-5">
          <h2 id="losing" className="flex items-center gap-2 font-display text-lg font-semibold">
            <TrendingDown className="size-5 text-down" aria-hidden /> {e.losingTitle}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t.f(e.losingHint, { from: year - 5, to: year })}</p>
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {losing.map((r) => (
              <li key={r.iso3} className="flex items-baseline justify-between gap-3 rounded-xl bg-card px-3 py-2 text-sm">
                <span className="font-medium">{r.name}</span>
                <span className="tabular-nums text-muted-foreground">
                  {r.indiaSharePrevPct!.toFixed(1)}% → <span className="font-semibold text-down">{r.indiaSharePct!.toFixed(1)}%</span>
                </span>
              </li>
            ))}
          </ul>
        </aside>
      )}

      <Section id="finder" title={e.finderTitle} hint={t.f(e.finderHint, { year })} badge={badge(year)}>
        {rows.length ? <MarketFinder rows={rows} year={year} /> : <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">{e.empty}</p>}
      </Section>

      <Section id="bench" title={e.benchTitle} hint={<>{t.f(e.benchHint, { year })} <Term id="cif" /></>} badge={badge(year)}>
        <BenchmarkTable rows={benchRows} t={t} year={year} />
      </Section>

      <Section id="duty" title={e.duty.title} hint={<>{e.duty.hint} <Term id="mfn" /></>}
        badge={t.f(e.source, { period: dutyYear || "–", source: TARIFF_SOURCE_NAME }) + (toName ? ` · ${toName}` : "")}>
        <DutyCheck lines={dutyLines} countries={dutyOptions} to={to} toName={toName} t={t} />
      </Section>

      <Section id="docs" title={e.compliance.title}
        hint={to ? t.f(e.compliance.hint, { product: name, country: toName }) : t.f(e.compliance.hintAny, { product: name })}
        badge={t.f(e.compliance.source, { date: docsDate ? formatDate(docsDate.slice(0, 10), locale) : "–" })}>
        <ComplianceList rows={docs} countryName={toName || null} t={t} />
      </Section>

      {alertsAvailable() && <AlertSignup key={to ?? "any"} hs={info.code} product={name} to={to} countryName={toName || null} />}

      <Section id="trend" title={e.trendTitle} hint={<CurText text={e.trendHint} />} badge={badge(trend.at(-1)?.year ?? year)}>
        <div className="rounded-2xl border bg-card p-4 sm:p-5"><PriceTrendChart points={trend} /></div>
      </Section>

      {monthly.length > 0 && (
        <Section id="monthly" title={e.monthlyTitle} hint={<CurText text={e.monthlyHint} />} badge={badge(lastMonth ? `${lastMonth.slice(0, 4)}-${lastMonth.slice(4)}` : year)}>
          <div className="rounded-2xl border bg-card p-4 sm:p-5"><MonthlyBars points={monthly} /></div>
        </Section>
      )}

      {children.length > 0 && (
        <section aria-labelledby="sub" className="space-y-3">
          <h2 id="sub" className="font-display text-xl font-semibold tracking-tight">{e.subcodesTitle}</h2>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {children.map((c) => (
              <li key={c.code}>
                <Link href={`/export/${c.code}`} className="flex items-start gap-3 rounded-xl border bg-card p-3 text-sm hover:bg-accent/40">
                  <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs tabular-nums">{c.code}</span>
                  <span className="line-clamp-2">{c.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ExportProduct {...props} />
    </Suspense>
  );
}
