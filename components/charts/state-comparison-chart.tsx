"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useUnit } from "@/components/price/use-unit";
import { formatPrice } from "@/lib/format";
import { useI18n } from "@/components/i18n/i18n-provider";
import { UNITS } from "@/lib/units";
import { cn } from "@/lib/utils";
import { formatTick } from "./chart-tooltip";

export type StateBar = { slug: string; name: string; avgModal: number; minPrice: number; maxPrice: number; markets: number };

/** 1, 2, 2.5 or 5 × 10^n: a readable tick step for roughly `target` intervals. */
function niceStep(span: number, target = 4) {
  const raw = span / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 2.5, 5, 10].find((m) => m * pow >= raw) ?? 10) * pow;
}

/**
 * States compared on one price axis: a dot for the average modal price and a bar for that day's min–max range,
 * with the all-India average as a dashed reference. Positions encode price, so the axis need not start at zero,
 * which keeps close prices (₹7,200 vs ₹8,700) visibly apart. Each row links to the state's page for the commodity.
 */
export function StateComparisonChart({
  states, commoditySlug, overall, highlight,
}: {
  states: StateBar[]; commoditySlug: string;
  /** All-India average modal price (per quintal), drawn as a reference line. */
  overall?: number | null;
  /** Slug of a state to emphasise (e.g. the one picked in the filters). */
  highlight?: string;
}) {
  const unit = useUnit();
  const t = useI18n();
  const { m } = t;
  const data = useMemo(() => [...states].sort((a, b) => b.avgModal - a.avgModal), [states]);

  const { lo, hi, ticks } = useMemo(() => {
    if (!data.length) return { lo: 0, hi: 1, ticks: [] as number[] };
    let min = Math.min(...data.map((s) => s.minPrice));
    let max = Math.max(...data.map((s) => s.maxPrice));
    if (overall != null) { min = Math.min(min, overall); max = Math.max(max, overall); }
    if (max - min < 1) { min -= 50; max += 50; }
    const step = niceStep(max - min);
    const lo = Math.max(0, Math.floor(min / step) * step);
    const hi = Math.ceil(max / step) * step;
    const ticks: number[] = [];
    for (let t = lo; t <= hi + step / 2; t += step) ticks.push(t);
    return { lo, hi, ticks };
  }, [data, overall]);

  if (!data.length) return null;
  const x = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const price = (v: number) => formatPrice(v, unit);
  const showOverall = overall != null && data.length > 1;
  // Phones: name and value on one line, the plot full-width beneath. sm and up: label | plot | value columns,
  // identical in every row, so one overlay can draw the grid and the reference line behind all rows.
  const cols = "sm:grid sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_5.5rem] sm:items-center sm:gap-x-3";
  const compact = hi >= 10_000;
  const tick = (v: number) => {
    const u = v * UNITS[unit].factor;
    return compact ? `₹${new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(u)}` : formatTick(u);
  };
  const grid = (
    <>
      {ticks.map((t) => <span key={t} className="absolute inset-y-0 border-l border-border" style={{ left: x(t) }} />)}
      {showOverall && <span className="absolute inset-y-0 border-l border-dashed border-foreground/50" style={{ left: x(overall!) }} />}
    </>
  );

  return (
    <figure className="space-y-3">
      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-muted-foreground">
        <span>{t.f(m.chart.stateCaption, { unit: m.units[unit].label })}</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1" aria-hidden>
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-chart-1" />{m.chart.legendAvg}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-4 rounded-full bg-chart-1/25 dark:bg-chart-1/40" />{m.chart.legendRange}</span>
          {showOverall && (
            <span className="inline-flex items-center gap-1.5"><span className="h-3 border-l border-dashed border-foreground/60" />{m.chart.legendOverall}</span>
          )}
        </span>
      </figcaption>

      <div className="relative">
        {/* Grid lines and the India average, behind the rows, spanning the plot column only. */}
        <div className={cn(cols, "pointer-events-none absolute inset-0 hidden")} aria-hidden>
          <div />
          <div className="relative h-full">{grid}</div>
          <div />
        </div>

        <ol className="relative">
          {data.map((s) => (
            <li key={s.slug}>
              <Link
                href={`/prices/${s.slug}/${commoditySlug}`}
                className={cn(
                  cols,
                  "group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-md py-1.5 outline-none hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring",
                  highlight === s.slug && "bg-muted/60",
                )}
                aria-label={t.f(m.chart.stateAria, { state: s.name, avg: price(s.avgModal), min: price(s.minPrice), max: price(s.maxPrice), markets: t.p(m.common.marketsCount, s.markets) })}
              >
                <span className="col-start-1 row-start-1 min-w-0 pl-1.5 leading-tight max-sm:flex max-sm:items-baseline max-sm:gap-2">
                  <span className={cn("block truncate text-sm group-hover:underline underline-offset-4", highlight === s.slug && "font-semibold")}>{s.name}</span>
                  <span className="block text-[11px] text-muted-foreground tabular-nums">
                    {t.p(m.common.marketsCount, s.markets)}
                  </span>
                </span>
                <span className="relative col-span-2 row-start-2 mx-1.5 mt-1 h-5 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:mx-0 sm:mt-0">
                  <span className="sm:hidden" aria-hidden>{grid}</span>
                  <span
                    className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-chart-1/25 group-hover:bg-chart-1/35 dark:bg-chart-1/40 dark:group-hover:bg-chart-1/55"
                    style={{ left: x(s.minPrice), width: `max(6px, calc(${x(s.maxPrice)} - ${x(s.minPrice)}))` }}
                  />
                  <span
                    className="absolute top-1/2 size-3 -translate-1/2 rounded-full bg-chart-1 ring-2 ring-card transition-transform group-hover:scale-125"
                    style={{ left: x(s.avgModal) }}
                  />
                  {/* Hover card: value first, then range and market count. */}
                  <span
                    role="presentation"
                    className="pointer-events-none absolute bottom-full z-10 mb-2 hidden w-max -translate-x-1/2 rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md group-hover:block group-focus-visible:block"
                    style={{ left: `clamp(5rem, ${x(s.avgModal)}, calc(100% - 5rem))` }}
                  >
                    <span className="mb-1 block font-medium text-muted-foreground">{s.name}</span>
                    <span className="block"><b className="tabular-nums">{price(s.avgModal)}</b> <span className="text-muted-foreground">{m.chart.avgModal}</span></span>
                    <span className="block"><b className="tabular-nums">{price(s.minPrice)} – {price(s.maxPrice)}</b> <span className="text-muted-foreground">{m.chart.minMax}</span></span>
                  </span>
                </span>
                <span className="col-start-2 row-start-1 pr-1.5 text-right text-sm font-medium tabular-nums sm:col-start-3">{price(s.avgModal)}</span>
              </Link>
            </li>
          ))}
        </ol>

        {/* Axis */}
        <div className={cn(cols, "mt-1 px-1.5 sm:px-0")} aria-hidden>
          <div className="max-sm:hidden" />
          <div className="relative h-4 text-[11px] text-muted-foreground tabular-nums">
            {ticks.map((t, i) => (
              <span
                key={t}
                className={cn("absolute top-0 whitespace-nowrap", i === 0 ? "" : i === ticks.length - 1 ? "-translate-x-full" : "-translate-x-1/2",
                  // Thin out labels on narrow screens; grid lines stay.
                  i % 2 === 1 && i !== ticks.length - 1 && "max-sm:hidden")}
                style={{ left: x(t) }}
              >
                {tick(t)}
              </span>
            ))}
          </div>
          <div className="max-sm:hidden" />
        </div>
      </div>
      {showOverall && (
        <p className="text-xs text-muted-foreground">
          {t.f(m.chart.overall, { price: price(overall!) })}
        </p>
      )}
    </figure>
  );
}
