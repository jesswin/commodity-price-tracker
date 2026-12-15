import { Suspense } from "react";
import { agreementsFor } from "@/lib/exim/fta";
import { Info } from "lucide-react";
import type { DutyLine, DutyRate } from "@/lib/exim/queries";
import type { ServerTranslator } from "@/lib/i18n/server";
import { CountrySelect } from "./country-select";
import { Term } from "./term";

function Rate({ r, t }: { r: DutyRate; t: ServerTranslator }) {
  const e = t.m.exim.duty;
  if (r.specificOnly) return <span className="text-xs text-muted-foreground">{e.specific}</span>;
  const range = r.minRatePct !== null && r.maxRatePct !== null && r.maxRatePct > r.minRatePct ? ` (${r.minRatePct}–${r.maxRatePct}%)` : "";
  return (
    <span className="tabular-nums">
      <span className="font-semibold">{r.ratePct}%</span>
      {range && <span className="text-xs text-muted-foreground">{range}</span>}
      {r.hasSpecific && <span className="ml-1 text-xs text-muted-foreground" title={e.partSpecific}>*</span>}
    </span>
  );
}

/** Duty Check: MFN vs India-specific rate for each 6-digit code, for one destination. Falls back clearly when WITS has nothing. */
export function DutyCheck({ lines, countries, to, toName, t }: {
  lines: DutyLine[]; countries: { iso3: string; name: string }[]; to: string | null; toName?: string; t: ServerTranslator;
}) {
  const e = t.m.exim.duty;
  const agreements = to ? agreementsFor(to) : [];
  const withData = lines.filter((l) => l.mfn || l.india);
  const anyIndia = withData.some((l) => l.india);
  const anyPartSpecific = withData.some((l) => l.mfn?.hasSpecific || l.india?.hasSpecific);
  return (
    <div className="space-y-3">
      {countries.length > 0 && (
        <Suspense fallback={<div className="h-14" />}>
          <CountrySelect options={countries} value={to} label={e.destination} />
        </Suspense>
      )}
      {!to || withData.length === 0 ? (
        <p className="flex items-start gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />{t.m.exim.duty.missing}
        </p>
      ) : (
        <>
          {agreements.length > 0 ? (
            <p className="flex items-start gap-2 rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t.f(e.agreement, { agreements: agreements.map((a) => a.name).join(", "), country: toName ?? to ?? "" })}
            </p>
          ) : !anyIndia && (
            <p className="flex items-start gap-2 rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />{e.noPref}
            </p>
          )}
          <ul className="space-y-2 md:hidden">
            {withData.map((l) => (
              <li key={l.hs6} className="rounded-xl border bg-card p-3 text-sm">
                <p className="flex items-start gap-2">
                  <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs tabular-nums">{l.hs6}</span>
                  <span className="line-clamp-2">{l.description}</span>
                </p>
                <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div><dt className="text-muted-foreground">{e.mfn}{l.mfn && ` · ${l.mfn.year}`}</dt><dd className="text-sm">{l.mfn ? <Rate r={l.mfn} t={t} /> : "–"}</dd></div>
                  <div><dt className="text-muted-foreground">{e.india}{l.india && ` · ${l.india.year}`}</dt><dd className="text-sm">{l.india ? <Rate r={l.india} t={t} /> : "–"}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
            <table className="w-full text-sm">
              <caption className="sr-only">{e.title}</caption>
              <thead className="border-b text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left font-medium"><Term id="hs">{e.code}</Term></th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">{e.product}</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium"><Term id="mfn">{e.mfn} <span className="font-normal">(%)</span></Term></th>
                  <th scope="col" className="px-3 py-2 text-right font-medium"><Term id="pref">{e.india} <span className="font-normal">(%)</span></Term></th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">{e.year}</th>
                </tr>
              </thead>
              <tbody>
                {withData.map((l) => (
                  <tr key={l.hs6} className="border-b last:border-0">
                    <td className="px-3 py-2 font-mono text-xs tabular-nums">{l.hs6}</td>
                    <td className="max-w-md px-3 py-2"><span className="line-clamp-2">{l.description}</span></td>
                    <td className="px-3 py-2 text-right">{l.mfn ? <Rate r={l.mfn} t={t} /> : "–"}</td>
                    <td className="px-3 py-2 text-right">{l.india ? <Rate r={l.india} t={t} /> : <span className="text-muted-foreground">–</span>}</td>
                    <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">{l.india?.year ?? l.mfn?.year ?? "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {anyPartSpecific && <p className="text-xs text-muted-foreground">* {e.partSpecific}</p>}
        </>
      )}
    </div>
  );
}
