import { formatPct, formatWeight } from "@/lib/format";
import { Money } from "@/components/currency/money";
import type { PriceBenchRow } from "@/lib/exim/queries";
import type { ServerTranslator } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

/** Price Benchmark: per destination, what was paid per kg for India's goods vs rivals and the market average. */
export function BenchmarkTable({ rows, t, year }: { rows: (PriceBenchRow & { localName: string; competitorName: string | null })[]; t: ServerTranslator; year: number }) {
  const e = t.m.exim;
  if (!rows.length) return <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{t.f(e.benchEmpty, { year })}</p>;
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[560px] text-sm">
        <caption className="sr-only">{t.f(e.benchHint, { year })}</caption>
        <thead className="border-b text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 text-left font-medium">{e.market}</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">{e.benchIndia} <span className="font-normal">($/kg)</span></th>
            <th scope="col" className="px-3 py-2 text-right font-medium">{e.benchAvg} <span className="font-normal">($/kg)</span></th>
            <th scope="col" className="px-3 py-2 text-right font-medium">{e.benchDiff} <span className="font-normal">(%)</span></th>
            <th scope="col" className="px-3 py-2 text-left font-medium">{e.benchCompetitor} <span className="font-normal">($/kg)</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const diff = r.indiaUv !== null && r.avgUv ? ((r.indiaUv - r.avgUv) / r.avgUv) * 100 : null;
            return (
              <tr key={r.iso3} className="border-b last:border-0">
                <th scope="row" className="px-3 py-2 text-left font-medium">
                  {r.localName}
                  {r.indiaKg && <span className="block text-xs font-normal text-muted-foreground">{formatWeight(r.indiaKg)}</span>}
                </th>
                <td className="px-3 py-2 text-right font-semibold tabular-nums">{r.indiaUv !== null ? <Money usd={r.indiaUv} period={year} style="unit" suffix="/kg" /> : "–"}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.avgUv !== null ? <Money usd={r.avgUv} period={year} style="unit" suffix="/kg" /> : "–"}</td>
                <td className={cn("px-3 py-2 text-right tabular-nums", diff !== null && (diff >= 0 ? "text-up" : "text-down"))}>
                  {diff !== null ? formatPct(diff) : "–"}
                </td>
                <td className="px-3 py-2 text-muted-foreground">
                  {r.competitor ? <>{r.competitorName} <span className="font-medium text-foreground tabular-nums"><Money usd={r.competitor.uv} period={year} style="unit" suffix="/kg" /></span></> : "–"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
