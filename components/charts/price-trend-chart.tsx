"use client";

import { useMemo, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { usePriceFormat } from "@/components/price/use-price";
import { useI18n } from "@/components/i18n/i18n-provider";
import type { HistoryPoint } from "@/lib/queries-types";
import { TooltipBox } from "./chart-tooltip";

const RANGES = { "7D": 7, "30D": 30, "90D": 90, "1Y": 365 } as const;
type Range = keyof typeof RANGES;

const dayMs = 86_400_000;
const toMs = (d: string) => Date.parse(`${d}T00:00:00Z`);

/** Modal price line over a min–max band. History comes from our own daily snapshots. */
export function PriceTrendChart({ points, defaultRange = "30D" }: { points: HistoryPoint[]; defaultRange?: Range }) {
  const pf = usePriceFormat();
  const t = useI18n();
  const { m } = t;
  const [range, setRange] = useState<Range>(defaultRange);

  const data = useMemo(() => {
    if (!points.length) return [];
    const last = toMs(points[points.length - 1].date);
    const from = last - (RANGES[range] - 1) * dayMs;
    return points
      .filter((p) => toMs(p.date) >= from)
      .map((p) => ({
        t: toMs(p.date),
        date: p.date,
        modal: p.modal * pf.factor,
        band: [p.min * pf.factor, p.max * pf.factor] as [number, number],
        raw: p,
      }));
  }, [points, range, pf]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {t.f(m.chart.trendCaption, { unit: pf.label() })}
        </p>
        <ToggleGroup variant="outline" size="sm" value={[range]} onValueChange={(v: string[]) => v[0] && setRange(v[0] as Range)} aria-label={m.chart.timeRange}>
          {(Object.keys(RANGES) as Range[]).map((r) => (
            <ToggleGroupItem key={r} value={r} className="px-2.5 text-xs">{m.chart.ranges[r]}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {data.length < 2 ? (
        <p className="rounded-2xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          {data.length === 1 ? t.f(m.chart.onlyOne, { date: t.date(data[0].date) }) : m.chart.noneInRange} {m.chart.fillsIn}
        </p>
      ) : (
        <div className="h-72 w-full" role="img" aria-label={t.f(m.chart.trendAria, { range: m.chart.ranges[range], days: data.length })}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeWidth={1} />
              <XAxis
                dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]}
                tickFormatter={(ms: number) => t.shortDate(ms)} tickLine={false} axisLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} minTickGap={24}
              />
              <YAxis
                tickFormatter={pf.tick} tickLine={false} axisLine={false} width={pf.cur === "INR" ? 56 : 64}
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} domain={["auto", "auto"]}
              />
              <Tooltip
                cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
                content={({ active, payload }) => {
                  const d = active && payload?.[0]?.payload;
                  if (!d) return null;
                  return (
                    <TooltipBox
                      title={t.date(d.date)}
                      rows={[
                        { key: "modal", label: m.chart.modal, value: pf.price(d.raw.modal), swatch: "line" },
                        { key: "range", label: m.chart.minMax, value: `${pf.price(d.raw.min)} – ${pf.price(d.raw.max)}`, swatch: "band" },
                      ]}
                    />
                  );
                }}
              />
              <Area dataKey="band" type="monotone" stroke="none" fill="var(--chart-1)" fillOpacity={0.12} isAnimationActive={false} activeDot={false} />
              <Line
                dataKey="modal" type="monotone" stroke="var(--chart-1)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
                dot={data.length <= 31 ? { r: 3, fill: "var(--chart-1)", stroke: "var(--card)", strokeWidth: 2 } : false}
                activeDot={{ r: 5, fill: "var(--chart-1)", stroke: "var(--card)", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
