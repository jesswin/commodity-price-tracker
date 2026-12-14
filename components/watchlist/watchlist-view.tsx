"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ProduceTile } from "@/components/price/produce-image";
import { Price } from "@/components/price/price";
import { Change } from "@/components/price/change";
import { UnitToggle } from "@/components/price/unit-toggle";
import { useI18n } from "@/components/i18n/i18n-provider";
import type { WatchPrice } from "@/lib/queries-types";
import { useWatchlist, watchId } from "@/lib/watchlist";

export function WatchlistView() {
  const { items, remove } = useWatchlist();
  const t = useI18n();
  const { m } = t;
  const [prices, setPrices] = useState<Map<string, WatchPrice> | null>(null);
  const [error, setError] = useState(false);
  const key = items.map(watchId).join("|");

  useEffect(() => {
    if (!items.length) return;
    const ctrl = new AbortController();
    // The language is part of the request (cookie), so re-fetch when it changes.
    fetch("/api/watchlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: items.map(({ state, district, market, commodity }) => ({ state, district, market, commodity })) }),
      signal: ctrl.signal,
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: { prices: WatchPrice[] }) => {
        setPrices(new Map(d.prices.map((p) => [watchId(p), p])));
        setError(false);
      })
      .catch((e) => e?.name !== "AbortError" && setError(true));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!items.length) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-[2rem] border border-dashed bg-gradient-to-b from-marigold/15 to-transparent px-6 py-14 text-center">
        <div aria-hidden className="flex -space-x-3">
          {["tomato", "onion", "potato"].map((pic, i) => (
            <ProduceTile key={pic} slug={pic} className={`size-16 rounded-full ring-4 ring-background ${i === 1 ? "-translate-y-2" : ""}`} />
          ))}
        </div>
        <p className="font-display text-2xl font-bold">{m.watchlist.emptyTitle}</p>
        <p className="max-w-sm text-sm text-muted-foreground">{m.watchlist.emptyBody}</p>
        <Button className="mt-1 h-11 rounded-full px-6 font-bold" render={<Link href="/" />} nativeButton={false}>{m.watchlist.browse}</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-muted-foreground">{t.p(m.watchlist.count, items.length)}</p>
        <UnitToggle />
      </div>
      {error && <p className="rounded-2xl border border-destructive/40 px-4 py-3 text-sm text-destructive">{m.watchlist.loadError}</p>}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => {
          const p = prices?.get(watchId(i));
          const href = `/market/${i.state}/${i.district}/${i.market}/${i.commodity}`;
          const name = p?.commodityName ?? i.commodityName;
          return (
            <li key={watchId(i)} className="group relative flex flex-col gap-3 rounded-3xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/5">
              <div className="flex items-start gap-3">
                <ProduceTile slug={i.commodity} className="size-14" />
                <div className="min-w-0 flex-1">
                  <Link href={href} prefetch={false} className="block truncate font-display text-lg font-bold after:absolute after:inset-0 group-hover:text-primary">
                    {name}
                  </Link>
                  <p className="truncate text-sm">{p?.marketName ?? i.marketName}</p>
                  <p className="truncate text-xs text-muted-foreground">{p ? `${p.districtName}, ${p.stateName}` : i.place}</p>
                </div>
                <Button variant="ghost" size="icon-sm" className="relative z-10 -mt-1 -mr-1 rounded-full"
                  aria-label={t.f(m.watchlist.removeItem, { commodity: name, market: i.marketName })} onClick={() => remove(i)}>
                  <X className="size-4 text-muted-foreground" />
                </Button>
              </div>
              {prices === null ? (
                <Skeleton className="h-12 rounded-2xl" />
              ) : p ? (
                <div className="flex items-end justify-between gap-2 rounded-2xl bg-muted/60 px-3 py-2">
                  <div>
                    <Price value={p.modal} className="block font-display text-2xl leading-none font-bold" />
                    <p className="mt-1 text-xs text-muted-foreground"><Price value={p.min} /> – <Price value={p.max} /></p>
                  </div>
                  <div className="text-right text-xs">
                    {p.changePct !== null && <Change pct={p.changePct} className="block text-sm" />}
                    <span className="text-muted-foreground">{t.date(p.date)}</span>
                  </div>
                </div>
              ) : (
                <p className="rounded-2xl bg-muted/60 px-3 py-3 text-sm text-muted-foreground">{m.watchlist.noData}</p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
