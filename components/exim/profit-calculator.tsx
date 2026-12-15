"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Link2 } from "lucide-react";
import { useI18n } from "@/components/i18n/i18n-provider";
import { formatINR, formatINRShort, formatUSD, formatUsdPerKg } from "@/lib/format";
import { computeProfit, PROFIT_PARAMS as P } from "@/lib/exim/profit";
import { cn } from "@/lib/utils";
import { TermInfo } from "./term";

export type Destination = {
  iso3: string; name: string;
  /** Prefill for the sale price, USD/kg, and where it came from. */
  sale: number | null; saleBasis: "india" | "avg" | null;
  /** Prefill for duty, %, and where it came from. */
  duty: number | null; dutyBasis: "mfn" | "india" | null; dutyYear: number | null;
};

export type ProfitInitial = { buy: string; processing: string; freight: string; to: string; duty: string; ddp: boolean; sale: string };

const n = (s: string) => (s.trim() === "" ? 0 : Number(s));

function Field({ id, label, unit, value, onChange, hint, term }: {
  id: string; label: React.ReactNode; unit: string; value: string; onChange: (v: string) => void; hint?: React.ReactNode; term?: React.ReactNode;
}) {
  const bad = value.trim() !== "" && !(Number(value) >= 0);
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-sm font-medium">{label}{term}</label>
      <div className={cn("flex h-11 items-center rounded-lg border bg-card focus-within:ring-2 focus-within:ring-ring", bad && "border-down")}>
        <input id={id} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(",", "."))} aria-invalid={bad}
          className="h-full min-w-0 flex-1 rounded-l-lg bg-transparent px-3 text-base tabular-nums outline-none" />
        <span className="shrink-0 px-3 text-xs text-muted-foreground">{unit}</span>
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Profit Calculator. Inputs live in the URL (replaceState), so the page link shares the exact calculation. */
export function ProfitCalculator({ initial, destinations, usdInr, fxDate, year, mandiHint }: {
  initial: ProfitInitial; destinations: Destination[]; usdInr: number | null; fxDate: string | null; year: number | null; mandiHint: string | null;
}) {
  const t = useI18n();
  const e = t.m.exim.profit;
  const [v, setV] = useState(initial);
  const [copied, setCopied] = useState(false);
  const dest = destinations.find((d) => d.iso3 === v.to) ?? null;
  const set = (k: keyof ProfitInitial) => (val: string | boolean) => setV((s) => ({ ...s, [k]: val }));

  // Picking a destination refills duty and sale price from the data (the user can still edit both).
  const pickDestination = (iso3: string) => {
    const d = destinations.find((x) => x.iso3 === iso3);
    setV((s) => ({ ...s, to: iso3, duty: d?.duty != null ? String(d.duty) : "", sale: d?.sale != null ? d.sale.toFixed(2) : s.sale }));
  };

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const put = (k: string, val: string) => (val ? p.set(k, val) : p.delete(k));
    put(P.buy, v.buy); put(P.processing, v.processing); put(P.freight, v.freight); put(P.to, v.to);
    put(P.duty, v.duty); put(P.sale, v.sale); put(P.ddp, v.ddp ? "1" : "");
    const id = setTimeout(() => window.history.replaceState(null, "", `${window.location.pathname}?${p.toString()}`), 300);
    return () => clearTimeout(id);
  }, [v]);

  const result = useMemo(() => usdInr ? computeProfit({
    buyInrPerQuintal: n(v.buy), processingInrPerTonne: n(v.processing), freightUsdPerTonne: n(v.freight),
    dutyPct: n(v.duty), payDuty: v.ddp, saleUsdPerKg: n(v.sale), usdInr,
  }) : null, [v, usdInr]);

  const saleHint = dest?.saleBasis === "india" ? t.f(e.saleHint, { country: dest.name, year: year ?? "" })
    : dest?.saleBasis === "avg" ? t.f(e.saleHintAvg, { country: dest.name, year: year ?? "" }) : e.saleNone;
  const dutyHint = dest?.dutyBasis === "india" ? t.f(e.dutyHintIndia, { year: dest.dutyYear ?? "" })
    : dest?.dutyBasis === "mfn" ? t.f(e.dutyHint, { year: dest.dutyYear ?? "" }) : e.dutyNone;

  const loss = result !== null && result.marginUsd < 0;
  const rows = result ? [
    { label: e.buyCost, usd: result.buyUsd },
    { label: e.processingCost, usd: result.processingUsd },
    { label: e.freightCost, usd: result.freightUsd },
    ...(v.ddp ? [{ label: e.dutyCost, usd: result.dutyUsd }] : []),
  ] : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_minmax(320px,420px)]">
      <form className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5" onSubmit={(ev) => ev.preventDefault()}>
        <Field id="buy" label={e.buy} unit="₹/quintal" value={v.buy} onChange={set("buy")} hint={mandiHint ?? e.buyNone} />
        <Field id="proc" label={e.processing} unit="₹/tonne" value={v.processing} onChange={set("processing")} />
        <div className="space-y-1">
          <label htmlFor="to" className="text-sm font-medium">{e.destination}</label>
          <select id="to" value={v.to} onChange={(ev) => pickDestination(ev.target.value)}
            className="h-11 w-full rounded-lg border bg-card px-3 text-base">
            {destinations.map((d) => <option key={d.iso3} value={d.iso3}>{d.name}</option>)}
          </select>
        </div>
        <Field id="freight" label={e.freight} unit="US$/tonne" value={v.freight} onChange={set("freight")} hint={e.freightHint} />
        <Field id="sale" label={e.sale} unit="US$/kg" value={v.sale} onChange={set("sale")} hint={saleHint} term={<TermInfo id="cif" />} />
        <Field id="duty" label={e.duty} unit="%" value={v.duty} onChange={set("duty")} hint={dutyHint} term={<TermInfo id="mfn" />} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={v.ddp} onChange={(ev) => set("ddp")(ev.target.checked)} className="size-4 accent-foreground" />
          {e.ddp}<TermInfo id="ddp" />
        </label>
        <p className="text-xs text-muted-foreground">
          {e.fx}: {usdInr ? t.f(e.fxValue, { rate: usdInr.toFixed(2), date: fxDate ? t.date(fxDate) : "–" }) : "–"}
        </p>
      </form>

      <section aria-labelledby="result" className="h-fit space-y-4 rounded-2xl border bg-card p-4 sm:p-5 lg:sticky lg:top-20">
        <h2 id="result" className="font-display text-lg font-semibold">{e.result}</h2>
        {!result ? (
          <p className="text-sm text-muted-foreground">{e.invalid}</p>
        ) : (
          <>
            <div className={cn("rounded-xl p-4", loss ? "bg-down/10" : "bg-up/10")}>
              <p className="text-xs text-muted-foreground">{loss ? e.loss : e.margin} ({e.perTonne})</p>
              <p className={cn("font-display text-3xl font-bold tabular-nums", loss ? "text-down" : "text-up")} title={formatINR(result.marginInr)}>
                {formatINRShort(result.marginInr)}
              </p>
              <p className="text-sm tabular-nums text-muted-foreground">
                {formatUSD(result.marginUsd)}{result.marginPct !== null && ` · ${result.marginPct.toFixed(1)}%`}
              </p>
            </div>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3"><dt>{e.revenue}</dt><dd className="font-semibold tabular-nums">{formatUSD(result.revenueUsd)}</dd></div>
              {rows.map((r) => (
                <div key={r.label} className="flex justify-between gap-3 text-muted-foreground">
                  <dt>− {r.label}</dt><dd className="tabular-nums">{formatUSD(r.usd)}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-3 border-t pt-2"><dt>{e.cost}</dt><dd className="font-semibold tabular-nums">{formatUSD(result.costUsd)}</dd></div>
              <div className="flex justify-between gap-3 border-t pt-2">
                <dt>{e.breakeven}</dt>
                <dd className="font-semibold tabular-nums">{result.breakevenUsdPerKg !== null ? formatUsdPerKg(result.breakevenUsdPerKg) : "–"}</dd>
              </div>
            </dl>
          </>
        )}
        <button type="button" onClick={async () => { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
          className="inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium hover:bg-accent">
          {copied ? <Check className="size-4" aria-hidden /> : <Link2 className="size-4" aria-hidden />}{copied ? e.copied : e.share}
        </button>
        <p className="text-xs leading-relaxed text-muted-foreground">{e.disclaimer}</p>
      </section>
    </div>
  );
}
