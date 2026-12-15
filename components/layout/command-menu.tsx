"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Flag, Globe, Map as MapIcon, Search, Ship, Store } from "lucide-react";
import { ProduceImage } from "@/components/price/produce-image";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useI18n } from "@/components/i18n/i18n-provider";
import { NAV_ITEMS } from "@/lib/nav";
import type { SearchIndex } from "@/lib/queries-types";
import { searchProducts } from "@/lib/exim/search";

/**
 * Substring matching for names (cmdk's default fuzzy match ranks "Green Gram Dal" for "gondal").
 * Word-start matches rank highest, then substrings, then every query word found somewhere.
 */
function nameFilter(value: string, q: string): number {
  const v = value.toLowerCase();
  if (!q) return 1;
  const i = v.indexOf(q);
  if (i >= 0) return /[\s(/,-]/.test(v[i - 1] ?? " ") ? 1 : 0.8;
  const words = q.split(/\s+/);
  return words.every((w) => v.includes(w)) ? 0.5 : 0;
}

/** Best `limit` matches, ranked. Rendering only these keeps typing instant (the index has ~1,300 entries). */
function top<T>(items: T[], text: (x: T) => [name: string, extra?: string], q: string, limit: number): T[] {
  if (!q) return items.slice(0, limit);
  const scored: [T, number][] = [];
  for (const x of items) {
    const [name, extra = ""] = text(x);
    // A hit in the name itself beats a hit in the district / category alongside it.
    const s = Math.max(nameFilter(name, q) * 2, nameFilter(`${name} ${extra}`, q));
    if (s > 0) scored.push([x, s]);
  }
  return scored.sort((a, b) => b[1] - a[1]).slice(0, limit).map(([x]) => x);
}

/** ⌘K search across pages, states, markets and commodities. The index loads on first open. */
export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const router = useRouter();
  const { m } = useI18n();
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search).toLowerCase().trim();

  const results = useMemo(() => ({
    pages: top([
      ...NAV_ITEMS.map((i) => ({ href: i.href, icon: i.icon, label: m.nav[i.key], extra: i.key })),
      { href: "/export/countries", icon: Ship, label: m.exim.countries.title, extra: "countries buyers importers" },
    ], (i) => [i.label, i.extra], q, NAV_ITEMS.length + 1),
    commodities: index ? top(index.commodities, (c) => [`${c.name} ${c.alt ?? ""}`, c.category], q, q ? 8 : 6) : [],
    states: index ? top(index.states, (s) => [`${s.name} ${s.alt ?? ""}`], q, q ? 6 : 0) : [],
    markets: index ? top(index.markets, (x) => [x.name, x.sub], q, q ? 8 : 0) : [],
    // HS codes, names and Hindi keywords, with typo tolerance ("groundnot" → Groundnuts).
    products: index?.products && q ? searchProducts(index.products, q, 8) : [],
    countries: index?.countries && q ? top(index.countries, (c) => [c.name, c.alt], q, 6) : [],
  }), [index, q, m]);

  useEffect(() => {
    if (!open || index) return;
    fetch("/api/search-index")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setIndex)
      .catch(() => setFailed(true));
  }, [open, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    setSearch("");
    router.push(href);
  };

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        aria-label={m.header.search}
        className="h-10 w-10 justify-center gap-2 rounded-lg bg-card px-0 text-muted-foreground sm:w-full sm:max-w-64 sm:min-w-10 sm:justify-start sm:px-3"
      >
        <Search className="size-4" />
        <span className="hidden min-w-0 truncate sm:inline">{m.header.search}</span>
        <kbd className="ml-auto hidden rounded border bg-muted px-1.5 font-mono text-[10px] xl:inline-block">
          ⌘K
        </kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title={m.header.searchTitle} description={m.header.searchDescription}>
        <Command shouldFilter={false}>
          <CommandInput placeholder={m.header.searchPlaceholder} value={search} onValueChange={setSearch} />
          <CommandList>
            <CommandEmpty>{index || failed ? m.header.noResults : m.header.loading}</CommandEmpty>
            {results.pages.length > 0 && (
              <CommandGroup heading={m.header.pages}>
                {results.pages.map((item) => (
                  <CommandItem key={item.href} value={`page:${item.href}`} onSelect={() => go(item.href)}>
                    <item.icon className="size-4" />
                    {item.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {results.commodities.length > 0 && (
              <CommandGroup heading={m.nav.commodities}>
                {results.commodities.map((c) => (
                  <CommandItem key={c.slug} value={`commodity:${c.slug}`} onSelect={() => go(`/commodity/${c.slug}`)}>
                    <ProduceImage slug={c.slug} category={c.category} size={24} />
                    <span className="truncate">{c.name}</span>
                    <span className="ml-auto text-xs text-muted-foreground">{c.category}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {results.products.length > 0 && (
              <CommandGroup heading={m.nav.export}>
                {results.products.map((p) => (
                  <CommandItem key={p.code} value={`hs:${p.code}`} onSelect={() => go(`/export/${p.code}`)}>
                    <Globe className="size-4" />
                    <span className="w-12 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">{p.code}</span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate">{p.name}</span>
                      {p.parent && <span className="truncate text-xs text-muted-foreground">{p.parent}</span>}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {results.countries.length > 0 && (
              <CommandGroup heading={m.exim.countries.title}>
                {results.countries.map((c) => (
                  <CommandItem key={c.iso3} value={`country:${c.iso3}`} onSelect={() => go(`/export/country/${c.iso3}`)}>
                    <Flag className="size-4" />
                    <span className="truncate">{c.name}</span>
                    <span className="ml-auto font-mono text-xs text-muted-foreground">{c.iso3}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {results.states.length > 0 && (
              <CommandGroup heading={m.nav.states}>
                {results.states.map((st) => (
                  <CommandItem key={st.slug} value={`state:${st.slug}`} onSelect={() => go(`/prices/${st.slug}`)}>
                    <MapIcon className="size-4" />
                    {st.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {results.markets.length > 0 && (
              <CommandGroup heading={m.nav.markets}>
                {results.markets.map((mk) => (
                  <CommandItem key={mk.href} value={`market:${mk.href}`} onSelect={() => go(mk.href)}>
                    <Store className="size-4" />
                    <span className="truncate">{mk.name}</span>
                    <span className="ml-auto truncate text-xs text-muted-foreground">{mk.sub}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
