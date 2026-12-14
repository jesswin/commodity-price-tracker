"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Price } from "@/components/price/price";
import { Change } from "@/components/price/change";
import { ProduceTile } from "@/components/price/produce-image";
import { UnitToggle } from "@/components/price/unit-toggle";
import { useUnit } from "@/components/price/use-unit";
import { StarButton } from "@/components/watchlist/star-button";
import { useQueryNav } from "@/components/dashboard/filter-bar";
import { useI18n } from "@/components/i18n/i18n-provider";
import { formatNumber } from "@/lib/format";
import type { PriceFilters, PriceQuery, PriceRow, SortKey } from "@/lib/queries-types";
import { cn } from "@/lib/utils";

const SORTS = {
  name: { sort: "commodity", dir: "asc" },
  priceHigh: { sort: "modal", dir: "desc" },
  priceLow: { sort: "modal", dir: "asc" },
  rise: { sort: "change", dir: "desc" },
  fall: { sort: "change", dir: "asc" },
  market: { sort: "market", dir: "asc" },
} as const satisfies Record<string, { sort: SortKey; dir: "asc" | "desc" }>;
type SortOption = keyof typeof SORTS;
const SORT_KEYS = Object.keys(SORTS) as SortOption[];

const rowHref = (r: PriceRow) => `/market/${r.stateSlug}/${r.districtSlug}/${r.marketSlug}/${r.commoditySlug}`;
// AGMARKNET often repeats the crop name as its variety; that's noise.
const slug = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Compared by slug because the crop name may be translated while the variety stays English.
const showVariety = (r: PriceRow) => !!r.variety && r.variety !== "Other" && !r.commoditySlug.startsWith(slug(r.variety));
const showGrade = (g: string) => !!g && g !== "FAQ" && g !== "Local";

/**
 * Prices as a plain list: picture, name, where, one big price with the day's range under it. Search, sort and
 * paging run on the server through URL params, so the list stays quick with thousands of rows.
 */
export function PriceTable({
  rows, total, query, hide = [], emptyMessage, scope = {},
}: {
  rows: PriceRow[]; total: number; query: PriceQuery;
  /** Filters fixed by the page path (state, market…), so the CSV matches what's on screen. */
  scope?: PriceFilters;
  /** Facts fixed by the page (e.g. the state on a state page), left out of each row. */
  hide?: string[];
  emptyMessage?: string;
}) {
  const t = useI18n();
  const { m } = t;
  const unit = useUnit();
  const { nav, pending } = useQueryNav(query);
  const [search, setSearch] = useState(query.q ?? "");

  // Debounced search -> URL.
  useEffect(() => {
    if ((query.q ?? "") === search.trim()) return;
    const id = setTimeout(() => nav({ q: search.trim() || undefined }), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const sortKey = query.sort ?? "commodity";
  const dir = query.dir ?? (sortKey === "modal" || sortKey === "change" ? "desc" : "asc");
  const current = SORT_KEYS.find((k) => SORTS[k].sort === sortKey && SORTS[k].dir === dir) ?? "name";
  // Rise / fall only make sense once there is a previous day to compare with.
  const hasChange = rows.some((r) => r.changePct !== null) || current === "rise" || current === "fall";
  const options = SORT_KEYS.filter((k) =>
    ((k !== "rise" && k !== "fall") || hasChange) && (k !== "market" || !hide.includes("market")));

  const exportHref = useMemo(() => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...scope, ...query, page: undefined, pageSize: undefined })) {
      if (v !== undefined && v !== "") sp.set(k, String(v));
    }
    sp.set("unit", unit);
    return `/api/export?${sp}`;
  }, [scope, query, unit]);

  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 50;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(page * pageSize, total);
  const sameCommodity = hide.includes("commodity");

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 basis-full sm:max-w-xs sm:flex-1 sm:basis-auto">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={m.table.search}
            aria-label={m.table.searchLabel} className="h-10 rounded-full bg-card pl-9 shadow-sm" />
        </div>
        <Select
          items={Object.fromEntries(options.map((k) => [k, m.list[k]]))}
          value={current}
          onValueChange={(v) => { if (v) nav({ ...SORTS[v as SortOption] }); }}
        >
          <SelectTrigger aria-label={m.list.sort} className="h-9 w-auto min-w-0 rounded-full bg-card font-semibold">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((k) => <SelectItem key={k} value={k}>{m.list[k]}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="ml-auto flex items-center gap-1.5">
          <UnitToggle />
          <Button variant="ghost" size="icon-sm" render={<a href={exportHref} download />} nativeButton={false}
            aria-label={m.list.download} title={m.list.download}>
            <Download className="size-4" />
          </Button>
        </div>
      </div>

      <ul className={cn("divide-y overflow-hidden rounded-3xl border bg-card", pending && "opacity-60 transition-opacity")} aria-busy={pending}>
        {rows.length ? rows.map((r) => {
          const title = sameCommodity ? r.variety : r.commodity;
          const detail = sameCommodity
            ? (showGrade(r.grade) ? r.grade : "")
            : [showVariety(r) && r.variety, showGrade(r.grade) && r.grade].filter(Boolean).join(" · ");
          const place = [!hide.includes("market") && r.market, !hide.includes("district") && r.district, !hide.includes("state") && r.state]
            .filter(Boolean).join(", ");
          return (
            <li key={r.id} className="group relative flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/50 sm:px-4">
              <ProduceTile slug={r.commoditySlug} category={r.category} className="size-11" />
              <div className="min-w-0 flex-1 md:grid md:grid-cols-2 md:items-center md:gap-4">
                <div className="min-w-0">
                  <Link href={rowHref(r)} prefetch={false}
                    className="block truncate font-bold after:absolute after:inset-0 group-hover:text-primary">
                    {title}
                  </Link>
                  {detail && <p className="truncate text-xs text-muted-foreground">{detail}</p>}
                </div>
                {place && <p className="truncate text-xs text-muted-foreground md:text-sm">{place}</p>}
              </div>
              <div className="shrink-0 text-right">
                <Price value={r.modal} className="block font-display text-lg leading-tight font-bold" />
                <p className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                  <Price value={r.min} /> – <Price value={r.max} />
                </p>
              </div>
              {hasChange && (
                <div className="hidden w-16 shrink-0 justify-end text-xs sm:flex">
                  {r.changePct !== null && <Change pct={r.changePct} />}
                </div>
              )}
              {/* Sits above the row link's overlay so the star stays clickable. */}
              <div className="relative z-10 -mr-1 shrink-0">
                <StarButton item={{
                  state: r.stateSlug, district: r.districtSlug, market: r.marketSlug, commodity: r.commoditySlug,
                  marketName: r.market, commodityName: r.commodity, place: `${r.district}, ${r.state}`,
                }} />
              </div>
            </li>
          );
        }) : (
          <li className="p-10 text-center text-sm text-muted-foreground">
            {query.q ? t.f(m.table.noMatch, { q: query.q }) : (emptyMessage ?? m.table.noData)}
          </li>
        )}
      </ul>

      {total > 0 && (
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <p className="tabular-nums">{t.f(m.table.range, { from: formatNumber(from), to: formatNumber(to), total: formatNumber(total) })}</p>
          {pageCount > 1 && (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon-sm" aria-label={m.table.previous} disabled={page <= 1} onClick={() => nav({ page: page - 1 })}>
                <ChevronLeft className="size-4" />
              </Button>
              <span className="tabular-nums">{t.f(m.table.pageOf, { page, count: pageCount })}</span>
              <Button variant="outline" size="icon-sm" aria-label={m.table.next} disabled={page >= pageCount} onClick={() => nav({ page: page + 1 })}>
                <ChevronRight className="size-4" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
