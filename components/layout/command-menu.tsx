"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Map as MapIcon, Search, Store, Wheat } from "lucide-react";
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

/**
 * Substring matching for names (cmdk's default fuzzy match ranks "Green Gram Dal" for "gondal").
 * Word-start matches rank highest, then substrings, then every query word found somewhere.
 */
function nameFilter(value: string, search: string): number {
  const v = value.toLowerCase();
  const q = search.toLowerCase().trim();
  if (!q) return 1;
  const i = v.indexOf(q);
  if (i >= 0) return /[\s(/,-]/.test(v[i - 1] ?? " ") ? 1 : 0.8;
  const words = q.split(/\s+/);
  return words.every((w) => v.includes(w)) ? 0.5 : 0;
}

/** ⌘K search across pages, states, markets and commodities. The index loads on first open. */
export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const router = useRouter();
  const { m } = useI18n();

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
    router.push(href);
  };

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="h-9 w-full justify-start gap-2 text-muted-foreground sm:w-64"
      >
        <Search className="size-4" />
        <span className="truncate">{m.header.search}</span>
        <kbd className="ml-auto hidden rounded border bg-muted px-1.5 font-mono text-[10px] sm:inline-block">
          ⌘K
        </kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title={m.header.searchTitle} description={m.header.searchDescription}>
        <Command filter={nameFilter}>
          <CommandInput placeholder={m.header.searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{index || failed ? m.header.noResults : m.header.loading}</CommandEmpty>
            <CommandGroup heading={m.header.pages}>
              {NAV_ITEMS.map((item) => (
                <CommandItem key={item.href} value={`page ${m.nav[item.key]} ${item.key}`} onSelect={() => go(item.href)}>
                  <item.icon className="size-4" />
                  {m.nav[item.key]}
                </CommandItem>
              ))}
            </CommandGroup>
          {index && (
            <>
              <CommandGroup heading={m.nav.commodities}>
                {index.commodities.map((c) => (
                  <CommandItem key={c.slug} value={`commodity ${c.name} ${c.alt ?? ""} ${c.category}`} onSelect={() => go(`/commodity/${c.slug}`)}>
                    <Wheat className="size-4" />
                    <span className="truncate">{c.name}</span>
                    <span className="ml-auto text-xs text-muted-foreground">{c.category}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading={m.nav.states}>
                {index.states.map((st) => (
                  <CommandItem key={st.slug} value={`state ${st.name} ${st.alt ?? ""}`} onSelect={() => go(`/prices/${st.slug}`)}>
                    <MapIcon className="size-4" />
                    {st.name}
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading={m.nav.markets}>
                {index.markets.map((m) => (
                  <CommandItem key={m.href} value={`market ${m.name} ${m.sub}`} onSelect={() => go(m.href)}>
                    <Store className="size-4" />
                    <span className="truncate">{m.name}</span>
                    <span className="ml-auto truncate text-xs text-muted-foreground">{m.sub}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
