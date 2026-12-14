"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { Search, Store } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/components/i18n/i18n-provider";
import { cn } from "@/lib/utils";

export type MarketItem = {
  slug: string; name: string; district: string; districtSlug: string; state: string; stateSlug: string;
  /** Commodities reported today (0 = quiet today). */
  crops: number;
};

const norm = (s: string) => s.toLocaleLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
const href = (m: MarketItem) => `/market/${m.stateSlug}/${m.districtSlug}/${m.slug}`;

function MarketCard({ m, showState }: { m: MarketItem; showState?: boolean }) {
  const t = useI18n();
  return (
    <Link href={href(m)} prefetch={false}
      className={cn("group flex h-full items-center gap-3 rounded-2xl border bg-card p-3 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5",
        !m.crops && "opacity-60")}>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-marigold/30 text-marigold-foreground transition-transform group-hover:-rotate-6 dark:text-marigold">
        <Store className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{m.name}</span>
        <span className="block truncate text-xs text-muted-foreground">{showState ? `${m.district}, ${m.state}` : m.district}</span>
      </span>
      {m.crops > 0 && (
        <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground tabular-nums">
          {t.p(t.m.common.commoditiesCount, m.crops)}
        </span>
      )}
    </Link>
  );
}

/** Find any mandi: type a name or district, or pick a state to see all its markets by district. */
export function MarketsBrowser({ markets, states }: { markets: MarketItem[]; states: { slug: string; name: string; count: number }[] }) {
  const t = useI18n();
  const { m } = t;
  const [q, setQ] = useState("");
  const [state, setState] = useState<string | null>(null);
  const query = norm(useDeferredValue(q).trim());

  const view = useMemo(() => {
    const pool = state ? markets.filter((x) => x.stateSlug === state) : markets;
    if (query) {
      return { kind: "search" as const, items: pool.filter((x) => norm(`${x.name} ${x.district} ${x.state}`).includes(query)).slice(0, 60) };
    }
    if (state) {
      const byDistrict = new Map<string, { name: string; items: MarketItem[] }>();
      for (const x of pool) {
        const d = byDistrict.get(x.districtSlug) ?? { name: x.district, items: [] };
        d.items.push(x);
        byDistrict.set(x.districtSlug, d);
      }
      return { kind: "state" as const, districts: [...byDistrict.values()].sort((a, b) => a.name.localeCompare(b.name)) };
    }
    return { kind: "busiest" as const, items: [...markets].sort((a, b) => b.crops - a.crops).slice(0, 12) };
  }, [markets, state, query]);

  const chip = (active: boolean) => cn("h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition-all",
    active ? "bg-foreground text-background shadow-sm" : "border bg-card text-foreground/80 hover:-translate-y-0.5");

  return (
    <div className="space-y-5">
      <div className="relative sm:max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={m.marketsPage.find}
          aria-label={m.marketsPage.find} className="h-11 rounded-full bg-card pl-10 text-base shadow-sm" />
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label={m.common.state}>
        <button type="button" className={chip(!state)} aria-pressed={!state} onClick={() => setState(null)}>{m.filters.allStates}</button>
        {states.map((s) => (
          <button key={s.slug} type="button" className={chip(state === s.slug)} aria-pressed={state === s.slug}
            onClick={() => setState(state === s.slug ? null : s.slug)}>
            {s.name} <span className="ml-1 opacity-60 tabular-nums">{s.count}</span>
          </button>
        ))}
      </div>

      {view.kind === "busiest" && (
        <section aria-labelledby="busiest" className="space-y-3">
          <div>
            <h2 id="busiest" className="font-display text-2xl font-bold tracking-tight">{m.marketsPage.busiest}</h2>
            <p className="text-sm text-muted-foreground">{m.marketsPage.pickState}</p>
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {view.items.map((x) => <li key={href(x)}><MarketCard m={x} showState /></li>)}
          </ul>
        </section>
      )}
      {view.kind === "search" && (view.items.length ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {view.items.map((x) => <li key={href(x)}><MarketCard m={x} showState={!state} /></li>)}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">{t.f(m.marketsPage.noMatch, { q })}</p>
      ))}
      {view.kind === "state" && (
        <div className="space-y-6">
          {view.districts.map((d) => (
            <section key={d.name} className="space-y-2">
              <h2 className="font-display text-lg font-bold">{d.name}</h2>
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {d.items.map((x) => <li key={href(x)}><MarketCard m={x} /></li>)}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
