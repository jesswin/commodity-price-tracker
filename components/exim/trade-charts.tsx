"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TooltipBox } from "@/components/charts/chart-tooltip";
import { useI18n } from "@/components/i18n/i18n-provider";
import { formatWeight } from "@/lib/format";
import { useMoney } from "@/components/currency/use-currency";
import type { MonthPoint, PriceTrendPoint } from "@/lib/exim/queries";

const axis = { tickLine: false, axisLine: false, tick: { fill: "var(--muted-foreground)", fontSize: 11 } } as const;

function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/** India's FOB price vs the world's average CIF import price, $/kg by year. One axis, two series. */
export function PriceTrendChart({ points }: { points: PriceTrendPoint[] }) {
  const t = useI18n();
  const money = useMoney();
  const e = t.m.exim;
  const data = points.filter((p) => p.indiaFob !== null || p.worldCif !== null).map((p) => ({
    ...p,
    indiaFob: p.indiaFob === null ? null : money.usdValue(p.indiaFob, p.year),
    worldCif: p.worldCif === null ? null : money.usdValue(p.worldCif, p.year),
  }));
  if (data.length < 2) return <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{t.m.common.noDataYet}</p>;
  const series = [
    { key: "indiaFob", label: e.trendIndia, color: "var(--chart-1)" },
    { key: "worldCif", label: e.trendWorld, color: "var(--chart-3)" },
  ] as const;
  return (
    <div className="space-y-3">
      <Legend items={series.map((s) => ({ label: s.label, color: s.color }))} />
      <div className="h-64 w-full" role="img" aria-label={e.trendAria}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="year" {...axis} />
            <YAxis {...axis} width={money.code("USD") === "USD" ? 56 : 72} tickFormatter={(v: number) => money.fmt(v, "unit")} domain={[0, "auto"]} />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
              content={({ active, payload }) => {
                const d = active && (payload?.[0]?.payload as PriceTrendPoint | undefined);
                if (!d) return null;
                return (
                  <TooltipBox title={String(d.year)} rows={series.map((s) => ({
                    key: s.key, label: s.label, value: d[s.key] === null ? "–" : `${money.fmt(d[s.key]!, "unit")}/kg`,
                  }))} />
                );
              }}
            />
            {series.map((s) => (
              <Line key={s.key} dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} connectNulls
                dot={{ r: 4, fill: s.color, stroke: "var(--card)", strokeWidth: 2 }} activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2 }}
                isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

const monthLabel = (p: string, locale: string) =>
  new Intl.DateTimeFormat(locale === "en" ? "en-GB" : `${locale}-IN-u-nu-latn`, { month: "short", year: "2-digit", timeZone: "UTC" })
    .format(Date.UTC(+p.slice(0, 4), +p.slice(4, 6) - 1, 1));

/** India's monthly export value to the world. */
export function MonthlyBars({ points }: { points: MonthPoint[] }) {
  const t = useI18n();
  const money = useMoney();
  if (points.length < 2) return <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{t.m.common.noDataYet}</p>;
  const data = points.map((p) => ({ ...p, valueUsd: money.usdValue(p.valueUsd, p.period), label: monthLabel(p.period, t.locale) }));
  return (
    <div className="h-56 w-full" role="img" aria-label={t.m.exim.monthlyAria}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" {...axis} minTickGap={16} />
          <YAxis {...axis} width={money.code("USD") === "USD" ? 52 : 80} tickFormatter={(v: number) => money.fmt(v)} />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            content={({ active, payload }) => {
              const d = active && (payload?.[0]?.payload as (MonthPoint & { label: string }) | undefined);
              if (!d) return null;
              return (
                <TooltipBox title={d.label} rows={[
                  { key: "v", label: money.code("USD"), value: money.fmt(d.valueUsd, "full"), swatch: "bar" },
                  ...(d.kg ? [{ key: "kg", label: "", value: formatWeight(d.kg) }] : []),
                ]} />
              );
            }}
          />
          <Bar dataKey="valueUsd" fill="var(--chart-1)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** One bar per year, USD (e.g. India's exports to one country). */
export function YearBars({ points, ariaLabel }: { points: { year: number; usd: number }[]; ariaLabel: string }) {
  const t = useI18n();
  const money = useMoney();
  if (points.length < 2) return <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{t.m.common.noDataYet}</p>;
  const data = points.map((p) => ({ ...p, usd: money.usdValue(p.usd, p.year) }));
  return (
    <div className="h-56 w-full" role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="year" {...axis} />
          <YAxis {...axis} width={money.code("USD") === "USD" ? 52 : 80} tickFormatter={(v: number) => money.fmt(v)} />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            content={({ active, payload }) => {
              const d = active && (payload?.[0]?.payload as { year: number; usd: number } | undefined);
              if (!d) return null;
              return <TooltipBox title={String(d.year)} rows={[{ key: "v", label: money.code("USD"), value: money.fmt(d.usd, "full"), swatch: "bar" }]} />;
            }}
          />
          <Bar dataKey="usd" fill="var(--chart-1)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
