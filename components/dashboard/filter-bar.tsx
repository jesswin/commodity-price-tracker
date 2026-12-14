"use client";

import { useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { CATEGORIES } from "@/lib/categories";
import { formatDate } from "@/lib/format";
import type { FilterOptions, PriceQuery } from "@/lib/queries-types";
import { cn } from "@/lib/utils";

const ALL = "__all";
type Key = "state" | "district" | "market" | "commodity" | "category" | "date";

/** Builds the URL for a query change; cascading parents clear their children. */
export function useQueryNav(query: PriceQuery) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const nav = (patch: Partial<Record<keyof PriceQuery, string | number | undefined>>) => {
    const next: Record<string, string | number | undefined> = {
      date: query.date, state: query.state, district: query.district, market: query.market,
      commodity: query.commodity, category: query.category, q: query.q,
      sort: query.sort, dir: query.dir, size: query.pageSize === 50 ? undefined : query.pageSize,
      page: undefined, ...patch,
    };
    if ("state" in patch) next.district = next.market = undefined;
    if ("district" in patch) next.market = undefined;
    if ("pageSize" in patch) { next.size = patch.pageSize === 50 ? undefined : patch.pageSize; delete next.pageSize; }
    if (next.page === 1) next.page = undefined;
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v !== undefined && v !== "") sp.set(k, String(v));
    const qs = sp.toString();
    start(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  return { nav, pending };
}

function FilterSelect({
  label, value, options, onChange, disabled, allLabel,
}: {
  label: string; value?: string; options: { slug: string; name: string }[];
  onChange: (v?: string) => void; disabled?: boolean; allLabel: string;
}) {
  const items = useMemo(
    () => ({ [ALL]: allLabel, ...Object.fromEntries(options.map((o) => [o.slug, o.name])) }),
    [options, allLabel],
  );
  return (
    <Select
      items={items}
      value={value ?? ALL}
      onValueChange={(v) => onChange(v && v !== ALL ? String(v) : undefined)}
      disabled={disabled}
    >
      <SelectTrigger aria-label={label} className="h-9 w-full min-w-0 sm:w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-80">
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.slug} value={o.slug}>{o.name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function CommodityCombobox({
  value, options, onChange,
}: {
  value?: string; options: FilterOptions["commodities"]; onChange: (v?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.slug === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button variant="outline" role="combobox" aria-expanded={open} aria-label="Commodity"
            className="h-9 w-full justify-between font-normal sm:w-52" />
        }
      >
        <span className={cn("truncate", !selected && "text-muted-foreground")}>{selected?.name ?? "All commodities"}</span>
        <ChevronsUpDown className="size-4 opacity-50" />
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder="Search commodity…" />
          <CommandList>
            <CommandEmpty>No commodity found.</CommandEmpty>
            <CommandGroup>
              <CommandItem value="all commodities" onSelect={() => { onChange(undefined); setOpen(false); }}>
                All commodities
                {!value && <Check className="ml-auto size-4" />}
              </CommandItem>
              {options.map((o) => (
                <CommandItem key={o.slug} value={`${o.name} ${o.slug}`} onSelect={() => { onChange(o.slug); setOpen(false); }}>
                  <span className="truncate">{o.name}</span>
                  {o.slug === value && <Check className="ml-auto size-4" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export function FilterBar({
  options, query, dates, latestDate,
}: {
  options: FilterOptions; query: PriceQuery; dates: string[]; latestDate: string | null;
}) {
  const { nav, pending } = useQueryNav(query);
  const set = (k: Key) => (v?: string) => nav({ [k]: v });

  const districts = useMemo(() => options.districts.filter((d) => d.state === query.state), [options.districts, query.state]);
  const markets = useMemo(
    () => options.markets.filter((m) => m.state === query.state && m.district === query.district),
    [options.markets, query.state, query.district],
  );
  const commodities = useMemo(
    () => (query.category ? options.commodities.filter((c) => c.category === query.category) : options.commodities),
    [options.commodities, query.category],
  );
  const active = [query.state, query.commodity, query.category, query.date && query.date !== latestDate].some(Boolean);

  return (
    <div
      role="search"
      aria-label="Filter prices"
      aria-busy={pending}
      className={cn("grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center", pending && "opacity-70 transition-opacity")}
    >
      <FilterSelect label="State" allLabel="All states" value={query.state} options={options.states} onChange={set("state")} />
      <FilterSelect label="District" allLabel="All districts" value={query.district} options={districts}
        onChange={set("district")} disabled={!query.state} />
      <FilterSelect label="Market" allLabel="All markets" value={query.market} options={markets}
        onChange={set("market")} disabled={!query.district} />
      <CommodityCombobox value={query.commodity} options={commodities} onChange={set("commodity")} />
      <FilterSelect label="Category" allLabel="All categories" value={query.category}
        options={CATEGORIES.map((c) => ({ slug: c, name: c }))} onChange={set("category")} />
      <FilterSelect label="Date" allLabel={latestDate ? `Latest (${formatDate(latestDate)})` : "Latest"}
        value={query.date && query.date !== latestDate ? query.date : undefined}
        options={dates.filter((d) => d !== latestDate).map((d) => ({ slug: d, name: formatDate(d) }))}
        onChange={set("date")} />
      {active && (
        <Button variant="ghost" size="sm" className="h-9 justify-start sm:justify-center"
          onClick={() => nav({ state: undefined, commodity: undefined, category: undefined, date: undefined, q: undefined })}>
          <X className="size-4" /> Clear
        </Button>
      )}
    </div>
  );
}
