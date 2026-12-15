"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp } from "lucide-react";
import { useI18n } from "@/components/i18n/i18n-provider";
import { formatPct, formatWeight } from "@/lib/format";
import { CurrencyCode, Money } from "@/components/currency/money";
import { cn } from "@/lib/utils";
import type { MarketRow } from "@/lib/exim/queries";
import { TermInfo } from "./term";
import { WorldMap } from "./world-map";

type SortKey = "importsUsd" | "growthPct" | "unitValue" | "indiaSharePct";
/** A market row plus its MFN duty range (WITS), when known. */
export type FinderRow = MarketRow & { duty: { min: number; max: number } | null };

const dutyText = (d: FinderRow["duty"]) => (d ? (d.max > d.min ? `${d.min}–${d.max}%` : `${d.max}%`) : "–");
const FIRST = 15;

const pct = (v: number | null) => (v === null ? "–" : `${v < 0.1 && v > 0 ? "<0.1" : v.toFixed(v < 10 ? 1 : 0)}%`);

function Growth({ v }: { v: number | null }) {
  if (v === null) return <span className="text-muted-foreground">–</span>;
  return (
    <span className={cn("inline-flex items-center gap-0.5 tabular-nums", v > 0 ? "text-up" : v < 0 ? "text-down" : "")}>
      {v > 0 ? <ArrowUp className="size-3" aria-hidden /> : v < 0 ? <ArrowDown className="size-3" aria-hidden /> : null}
      {formatPct(v)}
    </span>
  );
}

function ShareBar({ r }: { r: MarketRow }) {
  const { m, f } = useI18n();
  if (r.indiaSharePct === null) return <span className="text-muted-foreground">–</span>;
  if (r.indiaSharePct === 0) return <span className="text-muted-foreground">{m.exim.notSupplied}</span>;
  return (
    <span className="flex min-w-28 items-center gap-2" title={r.indiaBasis === "mirror" ? m.exim.mirrorNote : undefined}>
      <span className="relative h-1.5 w-14 overflow-hidden rounded-full bg-muted" aria-hidden>
        <span className="absolute inset-y-0 left-0 rounded-full bg-chart-1" style={{ width: `${Math.max(3, Math.min(100, r.indiaSharePct))}%` }} />
      </span>
      <span className="font-medium tabular-nums">{pct(r.indiaSharePct)}{r.indiaBasis === "mirror" && "*"}</span>
      {r.indiaRank && <span className="text-xs text-muted-foreground tabular-nums">{f("#{rank}", { rank: r.indiaRank })}</span>}
    </span>
  );
}

function Price({ r, year }: { r: MarketRow; year: number }) {
  const { m } = useI18n();
  if (r.unitValue === null) return <span className="text-muted-foreground">–</span>;
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <Money usd={r.unitValue} period={year} style="unit" suffix="/kg" />
      {r.unitValueOutlier && <AlertTriangle className="size-3.5 text-down" aria-label={m.exim.outlier}><title>{m.exim.outlier}</title></AlertTriangle>}
    </span>
  );
}

/** Ranked import markets: a world map and a sortable table (cards on phones), hover-synced. */
export function MarketFinder({ rows, year }: { rows: FinderRow[]; year: number }) {
  const t = useI18n();
  const { m } = t;
  const e = m.exim;
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "importsUsd", desc: true });
  const [active, setActive] = useState<string | null>(null);
  const [all, setAll] = useState(false);

  const sorted = useMemo(() => {
    const s = [...rows].sort((a, b) => {
      const av = a[sort.key], bv = b[sort.key];
      if (av === null && bv === null) return 0;
      if (av === null) return 1; // missing values always last
      if (bv === null) return -1;
      return sort.desc ? bv - av : av - bv;
    });
    return s;
  }, [rows, sort]);
  const shown = all ? sorted : sorted.slice(0, FIRST);
  const mapData = useMemo(() => rows.map((r) => ({
    iso3: r.iso3, name: r.name, value: r.importsUsd,
    sub: r.indiaSharePct !== null ? `${e.indiaShare}: ${pct(r.indiaSharePct)}` : undefined,
  })), [rows, e.indiaShare]);

  const header = (key: SortKey, label: React.ReactNode, term?: Parameters<typeof TermInfo>[0]["id"], className?: string) => {
    const on = sort.key === key;
    return (
      <th scope="col" aria-sort={on ? (sort.desc ? "descending" : "ascending") : "none"} className={cn("px-3 py-2 text-right font-medium", className)}>
        <button type="button" onClick={() => setSort({ key, desc: on ? !sort.desc : true })}
          className={cn("inline-flex items-center gap-1 rounded hover:text-foreground", on && "text-foreground")}>
          {label}
          {on && (sort.desc ? <ArrowDown className="size-3" aria-hidden /> : <ArrowUp className="size-3" aria-hidden />)}
        </button>
        {term && <TermInfo id={term} />}
      </th>
    );
  };

  return (
    <div className="space-y-4">
      <WorldMap data={mapData} active={active} onActive={setActive} ariaLabel={t.f(e.mapAria, { year })} period={year} />

      {/* Phones: sort chips + cards */}
      <div className="flex flex-wrap items-center gap-1.5 md:hidden" role="group" aria-label={e.sortBy}>
        {([["importsUsd", e.imports], ["growthPct", e.growth], ["unitValue", e.price], ["indiaSharePct", e.indiaShare]] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={sort.key === k} onClick={() => setSort({ key: k, desc: true })}
            className={cn("h-8 rounded-full border px-3 text-xs font-medium", sort.key === k ? "border-foreground bg-foreground text-background" : "bg-card text-muted-foreground")}>
            {label}
          </button>
        ))}
      </div>
      <ol className="space-y-2 md:hidden">
        {shown.map((r, i) => (
          <li key={r.iso3} className="rounded-xl border bg-card p-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="min-w-0 truncate font-medium"><span className="mr-1.5 text-xs text-muted-foreground tabular-nums">{i + 1}</span>{r.name}</p>
              <p className="font-semibold"><Money usd={r.importsUsd} period={year} /></p>
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div><dt className="text-muted-foreground">{e.growth}</dt><dd><Growth v={r.growthPct} /></dd></div>
              <div><dt className="text-muted-foreground">{e.price}</dt><dd><Price r={r} year={year} /></dd></div>
              <div><dt className="text-muted-foreground">{e.duty.column}</dt><dd className="tabular-nums">{dutyText(r.duty)}</dd></div>
              <div><dt className="text-muted-foreground">{e.indiaShare}</dt><dd className="tabular-nums">{r.indiaSharePct === 0 ? e.notSupplied : pct(r.indiaSharePct)}{r.indiaRank ? ` · #${r.indiaRank}` : ""}</dd></div>
            </dl>
          </li>
        ))}
      </ol>

      {/* Tablets and up: table */}
      <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
        <table className="w-full text-sm">
          <caption className="sr-only">{t.f(e.finderHint, { year })}</caption>
          <thead className="border-b text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="w-10 px-3 py-2 text-left font-medium">#</th>
              <th scope="col" className="px-3 py-2 text-left font-medium">{e.market}</th>
              {header("importsUsd", <>{e.imports} <span className="font-normal">(<CurrencyCode />)</span></>)}
              {header("growthPct", e.growth, "cagr")}
              {header("unitValue", <>{e.price} <span className="font-normal">($/kg)</span></>, "unitValue")}
              <th scope="col" className="px-3 py-2 text-right font-medium">{e.duty.column}<TermInfo id="mfn" /></th>
              {header("indiaSharePct", e.indiaShare, "share", "text-left")}
              <th scope="col" className="px-3 py-2 text-left font-medium">{e.topSupplier}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={r.iso3} onMouseEnter={() => setActive(r.iso3)} onMouseLeave={() => setActive(null)}
                className={cn("border-b last:border-0 transition-colors", active === r.iso3 && "bg-muted")}>
                <td className="px-3 py-2 text-muted-foreground tabular-nums">{i + 1}</td>
                <th scope="row" className="px-3 py-2 text-left font-medium">{r.name}</th>
                <td className="px-3 py-2 text-right font-semibold"><Money usd={r.importsUsd} period={year} />{r.importsKg ? <span className="block text-[11px] font-normal text-muted-foreground tabular-nums">{formatWeight(r.importsKg)}</span> : null}</td>
                <td className="px-3 py-2 text-right"><Growth v={r.growthPct} /></td>
                <td className="px-3 py-2 text-right"><Price r={r} year={year} /></td>
                <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{dutyText(r.duty)}</td>
                <td className="px-3 py-2"><ShareBar r={r} /></td>
                <td className="max-w-48 truncate px-3 py-2 text-muted-foreground">
                  {r.topSupplier ? <>{r.topSupplier.name} <span className="tabular-nums">{pct(r.topSupplier.sharePct)}</span></> : "–"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        {rows.some((r) => r.indiaBasis === "mirror") ? <p>* {e.mirrorNote}</p> : <span />}
        {rows.length > FIRST && (
          <button type="button" onClick={() => setAll(!all)} className="h-9 rounded-lg border bg-card px-3 text-sm font-medium text-foreground hover:bg-accent">
            {all ? e.showLess : t.f(e.showAll, { count: rows.length })}
          </button>
        )}
      </div>
    </div>
  );
}
