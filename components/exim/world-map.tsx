"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "@/components/i18n/i18n-provider";
import { Money } from "@/components/currency/money";

type Geo = { width: number; height: number; countries: { iso3: string; d: string }[] };
let geoPromise: Promise<Geo> | null = null;
const loadGeo = () => (geoPromise ??= fetch("/geo/world.json").then((r) => (r.ok ? r.json() : Promise.reject(r.status))));

/** 5 steps of one hue (sequential), light → dark. Step 0 is "no data". */
const STEPS = [18, 36, 56, 78, 100];
const fill = (step: number) => `color-mix(in oklch, var(--chart-1) ${STEPS[step]}%, var(--muted))`;

export type MapDatum = { iso3: string; name: string; value: number; sub?: string };

/**
 * Choropleth of import value. Quantile classes so a few giant buyers don't wash out the rest.
 * Hover (or keyboard focus on the table) is shared with the table through `active` / `onActive`.
 */
export function WorldMap({ data, active, onActive, ariaLabel, highlight = "IND", period }: {
  data: MapDatum[]; active: string | null; onActive: (iso3: string | null) => void; ariaLabel: string; highlight?: string; period?: number | null;
}) {
  const { m } = useI18n();
  const [geo, setGeo] = useState<Geo | null>(null);
  const [failed, setFailed] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number; w: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => { loadGeo().then(setGeo, () => setFailed(true)); }, []);

  const { byIso, thresholds } = useMemo(() => {
    const byIso = new Map(data.map((d) => [d.iso3, d]));
    const vals = data.map((d) => d.value).filter((v) => v > 0).sort((a, b) => a - b);
    const q = (p: number) => vals[Math.min(vals.length - 1, Math.floor(p * vals.length))];
    return { byIso, thresholds: vals.length ? [q(0.2), q(0.4), q(0.6), q(0.8)] : [] };
  }, [data]);
  const stepOf = (v: number) => thresholds.filter((t) => v >= t).length;

  const hovered = active ? byIso.get(active) : undefined;
  if (failed) return null;

  return (
    <div className="space-y-2">
      <div ref={box} className="relative" onMouseLeave={() => { onActive(null); setPos(null); }}>
        <svg viewBox={`0 0 ${geo?.width ?? 960} ${geo?.height ?? 470}`} role="img" aria-label={ariaLabel} className="h-auto w-full">
          {geo?.countries.map((c, i) => {
            const d = byIso.get(c.iso3);
            const isActive = active === c.iso3;
            return (
              <path
                key={`${c.iso3}-${i}`} d={c.d}
                fill={c.iso3 === highlight ? "var(--foreground)" : d ? fill(stepOf(d.value)) : "var(--muted)"}
                fillOpacity={c.iso3 === highlight ? 0.85 : 1}
                stroke={isActive ? "var(--foreground)" : "var(--card)"}
                strokeWidth={isActive ? 1.5 : 0.5}
                className="transition-[stroke] duration-100"
                onMouseMove={(e) => {
                  if (!d) return;
                  const r = box.current!.getBoundingClientRect();
                  setPos({ x: e.clientX - r.left, y: e.clientY - r.top, w: r.width });
                  onActive(c.iso3);
                }}
              />
            );
          })}
          {!geo && <rect width="100%" height="100%" rx="12" fill="var(--muted)" className="animate-pulse" />}
        </svg>
        {hovered && pos && (
          <div
            className="pointer-events-none absolute z-10 min-w-36 rounded-md border bg-popover px-3 py-2 text-xs shadow-md"
            style={{ left: Math.max(0, Math.min(pos.x + 12, pos.w - 160)), top: Math.max(pos.y - 56, 0) }}
          >
            <p className="mb-1 font-medium text-muted-foreground">{hovered.name}</p>
            <p><span className="font-semibold tabular-nums"><Money usd={hovered.value} period={period} /></span></p>
            {hovered.sub && <p className="text-muted-foreground">{hovered.sub}</p>}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          {m.exim.mapLow}
          {STEPS.map((_, i) => <span key={i} aria-hidden className="h-2.5 w-5 rounded-[2px]" style={{ background: fill(i) }} />)}
          {m.exim.mapHigh}
        </span>
        <span className="flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-5 rounded-[2px] bg-muted ring-1 ring-border" />{m.exim.noDataMap}</span>
        <span className="flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-5 rounded-[2px] bg-foreground/85" />{m.common.india}</span>
      </div>
    </div>
  );
}
