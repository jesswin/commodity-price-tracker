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
        <span className="truncate">Search mandis, crops…</span>
        <kbd className="ml-auto hidden rounded border bg-muted px-1.5 font-mono text-[10px] sm:inline-block">
          ⌘K
        </kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Search states, markets and commodities">
        <Command filter={nameFilter}>
          <CommandInput placeholder="Search states, markets, commodities…" />
          <CommandList>
            <CommandEmpty>{index || failed ? "No results found." : "Loading…"}</CommandEmpty>
            <CommandGroup heading="Pages">
              {NAV_ITEMS.map((item) => (
                <CommandItem key={item.href} onSelect={() => go(item.href)}>
                  <item.icon className="size-4" />
                  {item.title}
                </CommandItem>
              ))}
            </CommandGroup>
          {index && (
            <>
              <CommandGroup heading="Commodities">
                {index.commodities.map((c) => (
                  <CommandItem key={c.slug} value={`commodity ${c.name} ${c.category}`} onSelect={() => go(`/commodity/${c.slug}`)}>
                    <Wheat className="size-4" />
                    <span className="truncate">{c.name}</span>
                    <span className="ml-auto text-xs text-muted-foreground">{c.category}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading="States">
                {index.states.map((st) => (
                  <CommandItem key={st.slug} value={`state ${st.name}`} onSelect={() => go(`/prices/${st.slug}`)}>
                    <MapIcon className="size-4" />
                    {st.name}
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading="Markets">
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
