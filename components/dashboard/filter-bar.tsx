"use client";

import { useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronsUpDown, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { CATEGORIES } from "@/lib/categories";
import { useI18n } from "@/components/i18n/i18n-provider";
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
      <SelectTrigger aria-label={label} className="h-10 w-full min-w-0 rounded-full bg-card px-4 font-semibold shadow-sm sm:w-48">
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
  const { m } = useI18n();
  const selected = options.find((o) => o.slug === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button variant="outline" role="combobox" aria-expanded={open} aria-label={m.common.commodity}
            className="h-10 w-full justify-between rounded-full bg-card px-4 font-semibold shadow-sm sm:w-56" />
        }
      >
        <span className={cn("truncate", !selected && "text-muted-foreground")}>{selected?.name ?? m.filters.allCommodities}</span>
        <ChevronsUpDown className="size-4 opacity-50" />
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder={m.filters.searchCommodity} />
          <CommandList>
            <CommandEmpty>{m.filters.noCommodity}</CommandEmpty>
            <CommandGroup>
              <CommandItem value={`all ${m.filters.allCommodities}`} onSelect={() => { onChange(undefined); setOpen(false); }}>
                {m.filters.allCommodities}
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
  const t = useI18n();
  const { m } = t;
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
  // State + crop cover most visits; the rest waits behind one button (and opens itself when one is in use).
  const extraInUse = [query.district, query.market, query.category, query.date && query.date !== latestDate].some(Boolean);
  const [more, setMore] = useState(extraInUse);
  const showMore = more || extraInUse;

  return (
    <div
      role="search"
      aria-label={m.filters.label}
      aria-busy={pending}
      className={cn("grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center", pending && "opacity-70 transition-opacity")}
    >
      <FilterSelect label={m.common.state} allLabel={m.filters.allStates} value={query.state} options={options.states} onChange={set("state")} />
      <CommodityCombobox value={query.commodity} options={commodities} onChange={set("commodity")} />
      {!extraInUse && (
        <Button variant="ghost" size="sm" className="h-10 justify-start rounded-full font-semibold text-muted-foreground sm:justify-center"
          aria-expanded={showMore} onClick={() => setMore(!showMore)}>
          <SlidersHorizontal className="size-4" /> {showMore ? m.filters.fewer : m.filters.more}
        </Button>
      )}
      {showMore && (
        <>
        <FilterSelect label={m.common.district} allLabel={m.filters.allDistricts} value={query.district} options={districts}
          onChange={set("district")} disabled={!query.state} />
        <FilterSelect label={m.common.market} allLabel={m.filters.allMarkets} value={query.market} options={markets}
          onChange={set("market")} disabled={!query.district} />
        <FilterSelect label={m.filters.category} allLabel={m.filters.allCategories} value={query.category}
          options={CATEGORIES.map((c) => ({ slug: c, name: t.category(c) }))} onChange={set("category")} />
        <FilterSelect label={m.common.date} allLabel={latestDate ? t.f(m.filters.latestOn, { date: t.date(latestDate) }) : m.filters.latest}
          value={query.date && query.date !== latestDate ? query.date : undefined}
          options={dates.filter((d) => d !== latestDate).map((d) => ({ slug: d, name: t.date(d) }))}
          onChange={set("date")} />
        </>
      )}
      {active && (
        <Button variant="ghost" size="sm" className="h-10 justify-start rounded-full font-semibold sm:justify-center"
          onClick={() => { setMore(false); nav({ state: undefined, commodity: undefined, category: undefined, date: undefined, q: undefined }); }}>
          <X className="size-4" /> {m.filters.clear}
        </Button>
      )}
    </div>
  );
}
