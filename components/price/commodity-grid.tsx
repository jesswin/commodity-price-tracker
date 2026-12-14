"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Price } from "@/components/price/price";
import { ProduceImage } from "@/components/price/produce-image";
import { UnitToggle } from "@/components/price/unit-toggle";
import { useI18n } from "@/components/i18n/i18n-provider";
import { cn } from "@/lib/utils";

export type GridItem = {
  slug: string; name: string; alt?: string; category: string; categoryLabel: string;
  markets: number; avg: number | null;
};

const norm = (s: string) => s.toLocaleLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

/** Every crop as a picture card. Typing filters instantly; chips narrow by category. */
export function CommodityGrid({ items, categories }: { items: GridItem[]; categories: { slug: string; name: string }[] }) {
  const t = useI18n();
  const { m } = t;
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const query = norm(useDeferredValue(q).trim());

  const shown = useMemo(() => items.filter((c) =>
    (!cat || c.category === cat) &&
    (!query || norm(c.name).includes(query) || (c.alt && norm(c.alt).includes(query)) || c.slug.includes(query))),
  [items, cat, query]);

  const chip = (active: boolean) => cn(
    "h-8 shrink-0 rounded-full border px-3 text-sm transition-colors",
    active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 basis-full sm:max-w-xs sm:flex-1 sm:basis-auto">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={m.commoditiesPage.find}
            aria-label={m.commoditiesPage.find} className="h-9 pl-8" />
        </div>
        <div className="ml-auto"><UnitToggle /></div>
      </div>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" role="group" aria-label={m.filters.category}>
        <button type="button" className={chip(!cat)} aria-pressed={!cat} onClick={() => setCat(null)}>{m.commoditiesPage.all}</button>
        {categories.map((c) => (
          <button key={c.slug} type="button" className={chip(cat === c.slug)} aria-pressed={cat === c.slug}
            onClick={() => setCat(cat === c.slug ? null : c.slug)}>{c.name}</button>
        ))}
      </div>
      {shown.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
          {shown.map((c) => (
            <li key={c.slug}>
              <Link href={`/commodity/${c.slug}`} prefetch={false}
                className={cn(
                  "flex h-full items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary/40 hover:bg-muted/40",
                  !c.markets && "opacity-60",
                )}>
                <ProduceImage slug={c.slug} category={c.category} size={48} className="size-11 sm:size-12" />
                <div className="min-w-0">
                  <p className="truncate font-medium">{c.name}</p>
                  {c.avg !== null ? <Price value={c.avg} className="block text-sm font-semibold" />
                    : <p className="text-sm text-muted-foreground">—</p>}
                  <p className="truncate text-xs text-muted-foreground">
                    {c.markets ? t.p(m.common.marketsCount, c.markets) : c.categoryLabel}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {t.f(m.commoditiesPage.noMatch, { q })}
        </p>
      )}
    </div>
  );
}
