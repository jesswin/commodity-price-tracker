"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Price } from "@/components/price/price";
import { ProduceTile } from "@/components/price/produce-image";
import { CategoryChips } from "@/components/price/category-chips";
import { UnitToggle } from "@/components/price/unit-toggle";
import { useUnit } from "@/components/price/use-unit";
import { useI18n } from "@/components/i18n/i18n-provider";
import { cn } from "@/lib/utils";

export type CropCard = {
  slug: string; name: string; alt?: string; category: string;
  /** Markets that reported it today (0 = not today). */
  markets: number;
  /** Average modal price per quintal, or null when nothing was reported. */
  avg: number | null;
};

const SORTS = ["popular", "name", "priceHigh", "priceLow"] as const;
type Sort = (typeof SORTS)[number];
const FIRST = 24;
const norm = (s: string) => s.toLocaleLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

/**
 * Crops as friendly picture cards, each crop once. Find-as-you-type, category chips and a sort menu all run in the
 * browser, so they are instant.
 */
export function CropGrid({ rows, base, categories }: {
  rows: CropCard[];
  /** Where a crop links to, e.g. "/commodity" or "/prices/gujarat". */
  base: string;
  categories: { slug: string; name: string }[];
}) {
  const t = useI18n();
  const { m } = t;
  const unit = useUnit();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("popular");
  const [all, setAll] = useState(false);
  const query = norm(useDeferredValue(q).trim());

  const sorted = useMemo(() => {
    const collator = new Intl.Collator(t.locale);
    const price = (r: CropCard, dir: 1 | -1) => (r.avg === null ? Infinity : dir * r.avg);
    const by: Record<Sort, (a: CropCard, b: CropCard) => number> = {
      popular: (a, b) => b.markets - a.markets || collator.compare(a.name, b.name),
      name: (a, b) => collator.compare(a.name, b.name),
      priceHigh: (a, b) => price(a, -1) - price(b, -1),
      priceLow: (a, b) => price(a, 1) - price(b, 1),
    };
    return rows
      .filter((r) => (!cat || r.category === cat) &&
        (!query || norm(r.name).includes(query) || (r.alt && norm(r.alt).includes(query)) || r.slug.includes(query)))
      .sort(by[sort]);
  }, [rows, cat, query, sort, t.locale]);
  const filtering = !!query || !!cat;
  const shown = all || filtering ? sorted : sorted.slice(0, FIRST);
  const label = (s: Sort) => (s === "popular" ? m.list.popular : m.list[s]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 basis-full sm:max-w-sm sm:flex-1 sm:basis-auto">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={m.commoditiesPage.find}
            aria-label={m.commoditiesPage.find} className="h-11 rounded-full bg-card pl-10 text-base shadow-sm" />
        </div>
        <Select items={Object.fromEntries(SORTS.map((s) => [s, label(s)]))} value={sort} onValueChange={(v) => v && setSort(v as Sort)}>
          <SelectTrigger aria-label={m.list.sort} className="h-9 w-auto min-w-0 rounded-full bg-card font-semibold"><SelectValue /></SelectTrigger>
          <SelectContent>{SORTS.map((s) => <SelectItem key={s} value={s}>{label(s)}</SelectItem>)}</SelectContent>
        </Select>
        <div className="ml-auto"><UnitToggle /></div>
      </div>
      <CategoryChips categories={categories} value={cat} onChange={setCat} allLabel={m.commoditiesPage.all} label={m.filters.category} />

      {shown.length ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((r) => (
            <li key={r.slug}>
              <Link href={`${base}/${r.slug}`} prefetch={false}
                className={cn(
                  "group flex h-full items-center gap-3 rounded-2xl border bg-card p-2.5 pr-4 transition-all",
                  "hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 active:scale-[0.99]",
                  !r.markets && "opacity-60",
                )}>
                <ProduceTile slug={r.slug} category={r.category} className="size-14" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{r.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {r.markets ? t.p(m.common.marketsCount, r.markets) : "—"}
                  </p>
                </div>
                {r.avg !== null && (
                  <div className="shrink-0 text-right leading-tight">
                    <Price value={r.avg} className="block font-display text-lg font-bold" />
                    <span className="text-[11px] text-muted-foreground">/{m.units[unit].short}</span>
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {t.f(m.commoditiesPage.noMatch, { q })}
        </p>
      )}
      {!all && !filtering && sorted.length > FIRST && (
        <div className="flex justify-center">
          <Button variant="outline" className="h-10 rounded-full px-6 font-semibold" onClick={() => setAll(true)}>
            {t.f(m.home.showAll, { count: sorted.length })}
          </Button>
        </div>
      )}
    </div>
  );
}
