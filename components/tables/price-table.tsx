"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  columnVisibilityFeature,
  createColumnHelper,
  tableFeatures,
  useTable,
  type ColumnVisibilityState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3, Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Price } from "@/components/price/price";
import { Change } from "@/components/price/change";
import { UnitToggle } from "@/components/price/unit-toggle";
import { useUnit } from "@/components/price/use-unit";
import { StarButton } from "@/components/watchlist/star-button";
import { useQueryNav } from "@/components/dashboard/filter-bar";
import { formatNumber } from "@/lib/format";
import { useI18n } from "@/components/i18n/i18n-provider";
import type { Translator } from "@/lib/i18n/translator";
import type { PriceFilters, PriceQuery, PriceRow } from "@/lib/queries-types";
import { cn } from "@/lib/utils";

const marketHref = (r: PriceRow) => `/market/${r.stateSlug}/${r.districtSlug}/${r.marketSlug}`;

type ColMeta = { label: (t: Translator) => string; numeric?: boolean; fixed?: boolean };
const features = tableFeatures({ columnVisibilityFeature, columnMeta: {} as ColMeta });
const helper = createColumnHelper<typeof features, PriceRow>();
const variety = (r: PriceRow) =>
  r.variety + (r.grade && r.grade !== "FAQ" && r.grade !== "Local" ? ` · ${r.grade}` : "");

const watchItem = (r: PriceRow) => ({
  state: r.stateSlug, district: r.districtSlug, market: r.marketSlug, commodity: r.commoditySlug,
  marketName: r.market, commodityName: r.commodity, place: `${r.district}, ${r.state}`,
});

const COLUMNS = helper.columns([
  helper.display({ id: "watch", meta: { label: (t) => t.m.common.watch, fixed: true }, cell: ({ row }) => <StarButton item={watchItem(row.original)} /> }),
  helper.display({ id: "state", meta: { label: (t) => t.m.common.state }, cell: ({ row }) => row.original.state }),
  helper.display({ id: "district", meta: { label: (t) => t.m.common.district }, cell: ({ row }) => row.original.district }),
  helper.display({
    id: "market",
    meta: { label: (t) => t.m.common.market },
    cell: ({ row }) => (
      <Link href={marketHref(row.original)} className="font-medium hover:text-primary hover:underline">
        {row.original.market}
      </Link>
    ),
  }),
  helper.display({
    id: "commodity",
    meta: { label: (t) => t.m.common.commodity },
    cell: ({ row }) => (
      <Link href={`${marketHref(row.original)}/${row.original.commoditySlug}`} className="hover:text-primary hover:underline">
        {row.original.commodity}
      </Link>
    ),
  }),
  helper.display({
    id: "variety",
    meta: { label: (t) => t.m.common.variety },
    cell: ({ row }) => <span className="text-muted-foreground">{variety(row.original)}</span>,
  }),
  helper.display({ id: "min", meta: { label: (t) => t.m.common.min, numeric: true }, cell: ({ row }) => <Price value={row.original.min} /> }),
  helper.display({
    id: "modal",
    meta: { label: (t) => t.m.common.modal, numeric: true },
    cell: ({ row }) => <Price value={row.original.modal} className="font-semibold" />,
  }),
  helper.display({ id: "max", meta: { label: (t) => t.m.common.max, numeric: true }, cell: ({ row }) => <Price value={row.original.max} /> }),
  helper.display({
    id: "change",
    meta: { label: (t) => t.m.common.change, numeric: true },
    cell: ({ row }) => <ChangeCell row={row.original} />,
  }),
  helper.display({
    id: "date",
    meta: { label: (t) => t.m.common.date },
    cell: ({ row }) => <DateCell date={row.original.date} />,
  }),
]);

function ChangeCell({ row }: { row: PriceRow }) {
  const t = useI18n();
  return (
    <span title={row.prevDate ? t.f(t.m.table.versus, { date: t.date(row.prevDate) }) : undefined}>
      <Change pct={row.changePct} />
    </span>
  );
}

function DateCell({ date }: { date: string }) {
  const t = useI18n();
  return <span className="whitespace-nowrap tabular-nums">{t.date(date)}</span>;
}

const VIS_KEY = "mandi:price-table-columns";

export function PriceTable({
  rows, total, query, hide = [], emptyMessage, scope = {},
}: {
  rows: PriceRow[]; total: number; query: PriceQuery;
  /** Filters fixed by the page path (state, market…), so exports match what's on screen. */
  scope?: PriceFilters;
  /** Columns that are fixed by the page (e.g. state on a state page): hidden and not toggleable. */
  hide?: string[];
  emptyMessage?: string;
}) {
  const hideState = hide.includes("state");
  const t = useI18n();
  const { m } = t;
  const { nav, pending } = useQueryNav(query);
  const [search, setSearch] = useState(query.q ?? "");
  const [visibility, setVisibility] = useState<ColumnVisibilityState>({});

  // Restore saved column choices after mount (localStorage is client-only).
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(VIS_KEY) ?? "{}");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
      setVisibility(saved);
    } catch {}
  }, []);

  // Debounced search -> URL.
  useEffect(() => {
    if ((query.q ?? "") === search.trim()) return;
    const t = setTimeout(() => nav({ q: search.trim() || undefined }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const hideKey = hide.join(",");
  const columnVisibility = useMemo(
    () => ({ ...visibility, ...Object.fromEntries(hideKey.split(",").filter(Boolean).map((c) => [c, false])) }),
    [visibility, hideKey],
  );

  // Sorting, search and paging are done by the server (URL params); the table owns column visibility.
  const table = useTable({
    features,
    data: rows,
    columns: COLUMNS,
    state: { columnVisibility },
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === "function" ? updater(columnVisibility) : updater;
      setVisibility(next);
      localStorage.setItem(VIS_KEY, JSON.stringify(next));
    },
    getRowId: (r) => String(r.id),
  });

  const unit = useUnit();
  const exportHref = useMemo(() => {
    const sp = new URLSearchParams();
    const all = { ...scope, ...query, page: undefined, pageSize: undefined };
    for (const [k, v] of Object.entries(all)) if (v !== undefined && v !== "") sp.set(k, String(v));
    sp.set("unit", unit);
    sp.set("cols", table.getVisibleLeafColumns().map((c) => c.id).filter((c) => c !== "watch").join(","));
    return `/api/export?${sp}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, query, unit, columnVisibility]);

  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 50;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(page * pageSize, total);
  const sortKey = query.sort ?? "commodity";
  const dir = query.dir ?? "asc";

  const toggleSort = (id: string) => {
    const numeric = ["min", "modal", "max", "change"].includes(id);
    const nextDir = sortKey === id ? (dir === "asc" ? "desc" : "asc") : numeric ? "desc" : "asc";
    nav({ sort: id, dir: nextDir });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 basis-full sm:basis-auto sm:flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={m.table.search}
            aria-label={m.table.searchLabel}
            className="h-9 pl-8"
          />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <UnitToggle />
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="sm" className="hidden h-8 md:inline-flex" />}>
              <Columns3 className="size-4" />
              <span className="hidden sm:inline">{m.table.columns}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {table.getAllLeafColumns().filter((c) => !hide.includes(c.id) && !c.columnDef.meta?.fixed).map((c) => (
                <DropdownMenuCheckboxItem
                  key={c.id}
                  checked={c.getIsVisible()}
                  onCheckedChange={(v) => c.toggleVisibility(!!v)}
                >
                  {c.columnDef.meta?.label(t)}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" size="sm" className="h-8" render={<a href={exportHref} download />} nativeButton={false}>
            <Download className="size-4" />
            <span className="hidden sm:inline">{m.table.csv}</span>
          </Button>
        </div>
      </div>

      {/* Phones: one card per price. Tablets and up: the full table. */}
      <ul className={cn("divide-y rounded-lg border bg-card md:hidden", pending && "opacity-60 transition-opacity")} aria-busy={pending}>
        {rows.length ? rows.map((r) => (
          <li key={r.id} className="flex items-start gap-3 p-3">
            <div className="min-w-0 flex-1">
              <Link href={`${marketHref(r)}/${r.commoditySlug}`} className="block truncate font-medium hover:text-primary">
                {r.commodity}
              </Link>
              <p className="truncate text-xs text-muted-foreground">{variety(r)}</p>
              {!hide.includes("market") && (
                <Link href={marketHref(r)} className="mt-1 block truncate text-xs hover:text-primary hover:underline">
                  {r.market}, {r.district}{hideState ? "" : `, ${r.state}`}
                </Link>
              )}
            </div>
            <div className="shrink-0 text-right">
              <Price value={r.modal} className="block font-semibold" />
              <p className="text-xs text-muted-foreground"><Price value={r.min} /> – <Price value={r.max} /></p>
              <Change pct={r.changePct} className="text-xs" />
            </div>
            <div className="-mr-1 -mt-1 shrink-0"><StarButton item={watchItem(r)} /></div>
          </li>
        )) : (
          <li className="p-8 text-center text-sm text-muted-foreground">
            {query.q ? t.f(m.table.noMatch, { q: query.q }) : (emptyMessage ?? m.table.noData)}
          </li>
        )}
      </ul>

      <div className={cn("hidden rounded-lg border bg-card md:block", pending && "opacity-60 transition-opacity")} aria-busy={pending}>
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className="hover:bg-transparent">
                {hg.headers.map((h) => {
                  const meta = h.column.columnDef.meta;
                  if (meta?.fixed) return <TableHead key={h.id} className="w-10"><span className="sr-only">{meta.label(t)}</span></TableHead>;
                  const active = sortKey === h.column.id;
                  const Icon = active ? (dir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
                  return (
                    <TableHead
                      key={h.id}
                      className={cn("h-10 whitespace-nowrap", meta?.numeric && "text-right")}
                      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(h.column.id)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                          active ? "text-foreground" : "text-muted-foreground",
                          meta?.numeric && "flex-row-reverse",
                        )}
                      >
                        {meta?.label(t)}
                        <Icon className={cn("size-3.5", !active && "opacity-40")} />
                      </button>
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cn("py-2", cell.column.columnDef.meta?.numeric && "text-right", cell.column.columnDef.meta?.fixed && "w-10 py-0 pr-0")}
                    >
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={table.getVisibleLeafColumns().length} className="h-32 text-center text-muted-foreground">
                  {query.q ? t.f(m.table.noMatch, { q: query.q }) : (emptyMessage ?? m.table.noData)}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <p className="tabular-nums">
          {total ? t.f(m.table.range, { from: formatNumber(from), to: formatNumber(to), total: formatNumber(total) }) : m.table.zero}
        </p>
        <div className="flex items-center gap-2">
          <Select
            items={Object.fromEntries([25, 50, 100].map((n) => [String(n), t.f(m.table.perPage, { n })]))}
            value={String(pageSize)}
            onValueChange={(v) => nav({ pageSize: Number(v) })}
          >
            <SelectTrigger size="sm" aria-label={m.table.rowsPerPage} className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[25, 50, 100].map((n) => (
                <SelectItem key={n} value={String(n)}>{t.f(m.table.perPage, { n })}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="tabular-nums">{t.f(m.table.pageOf, { page, count: pageCount })}</span>
          <Button variant="outline" size="icon-sm" aria-label={m.table.previous} disabled={page <= 1}
            onClick={() => nav({ page: page - 1 })}>
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="outline" size="icon-sm" aria-label={m.table.next} disabled={page >= pageCount}
            onClick={() => nav({ page: page + 1 })}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
