"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { useI18n } from "@/components/i18n/i18n-provider";
import { Input } from "@/components/ui/input";
import { ChangePct } from "@/components/exim/change-pct";
import { formatUSD, formatUSDShort } from "@/lib/format";

export type CountryItem = { iso3: string; name: string; englishName: string; usd: number; prevUsd: number | null; products: number };

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** India's destinations, biggest first, with search by local name, English name or ISO code. */
export function CountryBrowser({ items, year }: { items: CountryItem[]; year: number }) {
  const t = useI18n();
  const c = t.m.exim.countries;
  const [q, setQ] = useState("");
  const query = fold(useDeferredValue(q).trim());
  const shown = useMemo(
    () => (query ? items.filter((i) => fold(i.name).includes(query) || fold(i.englishName).includes(query) || i.iso3.toLowerCase() === query) : items),
    [items, query],
  );
  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input value={q} onChange={(ev) => setQ(ev.target.value)} placeholder={c.search} aria-label={c.search} className="h-11 rounded-xl bg-card pl-9" />
      </div>
      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t.f(c.noMatch, { q })}</p>
      ) : (
        <div className="overflow-hidden rounded-2xl border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 text-left font-medium">{c.country}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{t.f(c.exports, { year })}</th>
                <th scope="col" className="hidden px-3 py-2 text-right font-medium sm:table-cell">{t.f(c.change, { year: year - 1 })}</th>
                <th scope="col" className="hidden px-3 py-2 text-right font-medium md:table-cell">{c.products}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((i) => (
                <tr key={i.iso3} className="border-b last:border-0 hover:bg-accent/40">
                  <th scope="row" className="px-3 py-2.5 text-left font-medium">
                    <Link href={`/export/country/${i.iso3}`} className="hover:underline">{i.name}</Link>
                  </th>
                  <td className="px-3 py-2.5 text-right tabular-nums" title={formatUSD(i.usd)}>
                    {formatUSDShort(i.usd)}
                    <ChangePct now={i.usd} prev={i.prevUsd} className="ml-2 text-xs sm:hidden" />
                  </td>
                  <td className="hidden px-3 py-2.5 text-right sm:table-cell"><ChangePct now={i.usd} prev={i.prevUsd} /></td>
                  <td className="hidden px-3 py-2.5 text-right tabular-nums md:table-cell">{i.products}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
