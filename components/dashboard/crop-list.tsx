"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Price } from "@/components/price/price";
import { ProduceImage } from "@/components/price/produce-image";
import { UnitToggle } from "@/components/price/unit-toggle";
import { useI18n } from "@/components/i18n/i18n-provider";

export type CropRow = {
  slug: string; name: string; alt?: string; category: string; categoryLabel: string;
  markets: number; avg: number; min: number; max: number;
};

const SORTS = ["popular", "name", "priceHigh", "priceLow"] as const;
type Sort = (typeof SORTS)[number];
const FIRST = 30;
const norm = (s: string) => s.toLocaleLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

/** One row per crop (never the same crop twice). Tapping a crop opens its state-by-state (or market-by-market) view. */
export function CropList({ rows, base }: { rows: CropRow[]; /** Where a crop links to, e.g. "/commodity" or "/prices/gujarat". */ base: string }) {
  const t = useI18n();
  const { m } = t;
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("popular");
  const [all, setAll] = useState(false);
  const query = norm(useDeferredValue(q).trim());

  const sorted = useMemo(() => {
    const collator = new Intl.Collator(t.locale);
    const list = rows.filter((r) => !query || norm(r.name).includes(query) || (r.alt && norm(r.alt).includes(query)));
    const by: Record<Sort, (a: CropRow, b: CropRow) => number> = {
      popular: (a, b) => b.markets - a.markets || collator.compare(a.name, b.name),
      name: (a, b) => collator.compare(a.name, b.name),
      priceHigh: (a, b) => b.avg - a.avg,
      priceLow: (a, b) => a.avg - b.avg,
    };
    return list.sort(by[sort]);
  }, [rows, query, sort, t.locale]);
  const shown = all || query ? sorted : sorted.slice(0, FIRST);
  const label = (s: Sort) => (s === "popular" ? m.list.popular : m.list[s]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 basis-full sm:max-w-xs sm:flex-1 sm:basis-auto">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={m.commoditiesPage.find}
            aria-label={m.commoditiesPage.find} className="h-9 pl-8" />
        </div>
        <Select items={Object.fromEntries(SORTS.map((s) => [s, label(s)]))} value={sort} onValueChange={(v) => v && setSort(v as Sort)}>
          <SelectTrigger aria-label={m.list.sort} className="h-9 w-auto min-w-0"><SelectValue /></SelectTrigger>
          <SelectContent>{SORTS.map((s) => <SelectItem key={s} value={s}>{label(s)}</SelectItem>)}</SelectContent>
        </Select>
        <div className="ml-auto"><UnitToggle /></div>
      </div>

      {shown.length ? (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {shown.map((r) => (
            <li key={r.slug} className="group relative flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/50 sm:px-4">
              <ProduceImage slug={r.slug} category={r.category} size={44} className="size-10 sm:size-11" />
              <div className="min-w-0 flex-1">
                <Link href={`${base}/${r.slug}`} prefetch={false}
                  className="block truncate font-medium after:absolute after:inset-0 group-hover:text-primary">
                  {r.name}
                </Link>
                <p className="truncate text-xs text-muted-foreground">
                  {r.categoryLabel} · {t.p(m.common.marketsCount, r.markets)}
                </p>
              </div>
              {/* Average only: India-wide min/max is dominated by stray rows (₹5 tomatoes) and just adds noise here. */}
              <Price value={r.avg} className="shrink-0 font-semibold" />
              <ChevronRight className="size-4 shrink-0 text-muted-foreground/60 group-hover:text-primary" aria-hidden />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {t.f(m.commoditiesPage.noMatch, { q })}
        </p>
      )}
      {!all && !query && sorted.length > FIRST && (
        <Button variant="outline" className="w-full" onClick={() => setAll(true)}>
          {t.f(m.home.showAll, { count: sorted.length })}
        </Button>
      )}
    </div>
  );
}
