"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { useI18n } from "@/components/i18n/i18n-provider";
import { CategoryChips } from "@/components/price/category-chips";
import { ProduceTile } from "@/components/price/produce-image";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Money } from "@/components/currency/money";
import { HS_CATEGORIES, hsCategory, hsImage, type HsCategory } from "@/lib/exim/hs-visual";
import { searchProducts } from "@/lib/exim/search";

export type ProductCard = {
  code: string; name: string; description: string; keywords: string[];
  worldImportsUsd: number | null; indiaExportsUsd: number | null; year: number | null; children: number;
  /** The heading's 6-digit codes, biggest Indian exports first. */
  subs: { code: string; name: string; usd: number | null }[];
};

const norm = (s: string) => s.toLowerCase();

const SORTS = ["india", "world", "share", "name"] as const;
type Sort = (typeof SORTS)[number];

const sharePct = (p: ProductCard) => (p.indiaExportsUsd && p.worldImportsUsd ? (p.indiaExportsUsd / p.worldImportsUsd) * 100 : null);

/**
 * Export products as picture cards, like the crop grid: search (name, Hindi name or HS code), shelves and a
 * sort menu, all in the browser. Each card shows what India sells and its slice of the world market.
 */
export function ProductBrowser({ items }: { items: ProductCard[] }) {
  const t = useI18n();
  const e = t.m.exim;
  const c = e.catalog;
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<HsCategory | null>(null);
  const [sort, setSort] = useState<Sort>("india");
  const query = useDeferredValue(q).trim();

  const label: Record<Sort, string> = { india: c.sortIndia, world: c.sortWorld, share: c.sortShare, name: c.sortName };
  const catName: Record<HsCategory, string> = {
    grains: c.cGrains, pulses: c.cPulses, veg: c.cVeg, fruit: c.cFruit, spices: c.cSpices, oils: c.cOils, animal: c.cAnimal, other: c.cOther,
  };
  const categories = HS_CATEGORIES.filter((k) => items.some((i) => hsCategory(i.code) === k)).map((k) => ({ slug: k, name: catName[k] }));

  const shown = useMemo(() => {
    const pool = items.filter((i) => !cat || hsCategory(i.code) === cat);
    // 6-digit codes and their HS wording count as the heading's keywords, so "070310" or "cumin" finds the card.
    if (query) return searchProducts(pool.map((i) => ({ ...i, keywords: [...i.keywords, ...i.subs.flatMap((s) => [s.code, s.name])] })), query, pool.length);
    const collator = new Intl.Collator(t.locale);
    const by: Record<Sort, (a: ProductCard, b: ProductCard) => number> = {
      india: (a, b) => (b.indiaExportsUsd ?? -1) - (a.indiaExportsUsd ?? -1),
      world: (a, b) => (b.worldImportsUsd ?? -1) - (a.worldImportsUsd ?? -1),
      share: (a, b) => (sharePct(b) ?? -1) - (sharePct(a) ?? -1),
      name: (a, b) => collator.compare(a.name, b.name),
    };
    return [...pool].sort(by[sort]);
  }, [items, cat, query, sort, t.locale]);
  const maxShare = Math.max(1, ...items.map((i) => sharePct(i) ?? 0));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 basis-full sm:max-w-sm sm:flex-1 sm:basis-auto">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" value={q} onChange={(ev) => setQ(ev.target.value)} placeholder={e.searchPlaceholder} aria-label={e.searchPlaceholder}
            className="h-10 rounded-lg bg-card pl-10" />
        </div>
        <Select items={label} value={sort} onValueChange={(v) => v && setSort(v as Sort)}>
          <SelectTrigger aria-label={c.sort} className="h-9 w-auto min-w-0 rounded-lg bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>{SORTS.map((s) => <SelectItem key={s} value={s}>{label[s]}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <CategoryChips categories={categories} value={cat} onChange={(v) => setCat(v as HsCategory | null)} allLabel={c.cAll} label={c.category} />

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t.f(e.noMatch, { q: query })}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => {
            const share = sharePct(p);
            // Sub-codes worth a chip: the ones India actually ships (≥ 2% of the heading), matches first while searching.
            const q = norm(query);
            const subs = p.subs
              .filter((s) => (q && (s.code.startsWith(q) || norm(s.name).includes(q))) || (s.usd && p.indiaExportsUsd && s.usd >= p.indiaExportsUsd * 0.02))
              .sort((a, b) => Number(!!q && !(a.code.startsWith(q) || norm(a.name).includes(q))) - Number(!!q && !(b.code.startsWith(q) || norm(b.name).includes(q))) || (b.usd ?? 0) - (a.usd ?? 0))
              .slice(0, 3);
            return (
              <li key={p.code}
                className="group relative flex h-full flex-col gap-3 rounded-2xl border bg-card p-3 transition-all hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-sm">
                  <div className="flex items-center gap-3">
                    <ProduceTile slug={hsImage(p.code)} className="size-14" />
                    <div className="min-w-0 flex-1">
                      <Link href={`/export/${p.code}`} prefetch={false} className="line-clamp-2 leading-snug font-semibold after:absolute after:inset-0 after:rounded-2xl">{p.name}</Link>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">HS {p.code}</p>
                    </div>
                    <div className="shrink-0 text-right leading-tight">
                      {p.indiaExportsUsd ? <Money usd={p.indiaExportsUsd} period={p.year} className="block font-display text-lg font-semibold" />
                        : <span className="block font-display text-lg font-semibold">–</span>}
                      <span className="text-[11px] text-muted-foreground"><span className="hidden sm:inline">{e.indiaExports}{p.year ? ", " : ""}</span>{p.year}</span>
                    </div>
                  </div>
                  {share !== null ? (
                    <div className="mt-auto space-y-1">
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, (share / maxShare) * 100)}%` }} />
                      </div>
                      <p className="flex justify-between gap-2 text-[11px] text-muted-foreground">
                        <span>{t.f(e.home.shareOfWorld, { share: `${share >= 10 ? share.toFixed(0) : share.toFixed(1)}%` })}</span>
                        <span>{e.worldImports} {p.worldImportsUsd ? <Money usd={p.worldImportsUsd} period={p.year} /> : "–"}</span>
                      </p>
                    </div>
                  ) : (
                    <p className="mt-auto text-xs text-muted-foreground">{e.noData}</p>
                  )}
                  {subs.length > 0 && (
                    <div className="space-y-1 border-t pt-2">
                      <p className="text-[10px] font-medium tracking-wider text-muted-foreground uppercase">{e.currency.inside}</p>
                      <ul className="space-y-0.5">
                        {subs.map((s) => (
                          <li key={s.code}>
                            <Link href={`/export/${s.code}`} prefetch={false} title={s.name}
                              className="relative z-10 flex items-baseline gap-2 rounded-md px-1 py-0.5 text-xs hover:bg-accent">
                              <span className="font-mono text-[11px] font-semibold tabular-nums">{s.code}</span>
                              <span className="min-w-0 flex-1 truncate text-muted-foreground">{s.name}</span>
                              {s.usd ? <Money usd={s.usd} period={p.year} className="shrink-0 font-medium" /> : null}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
