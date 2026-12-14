"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Price } from "@/components/price/price";
import { Change } from "@/components/price/change";
import { UnitToggle } from "@/components/price/unit-toggle";
import { formatDate } from "@/lib/format";
import type { WatchPrice } from "@/lib/queries-types";
import { useWatchlist, watchId } from "@/lib/watchlist";

export function WatchlistView() {
  const { items, remove } = useWatchlist();
  const [prices, setPrices] = useState<Map<string, WatchPrice> | null>(null);
  const [error, setError] = useState(false);
  const key = items.map(watchId).join("|");

  useEffect(() => {
    if (!items.length) return;
    const ctrl = new AbortController();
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
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-16 text-center">
        <Star className="size-6 text-muted-foreground" aria-hidden />
        <p className="font-medium">Your watchlist is empty</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Tap the star next to any commodity in a price table to follow it here. Your list is saved in this browser only.
        </p>
        <Button className="mt-2" render={<Link href="/" />} nativeButton={false}>Browse prices</Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{items.length} item{items.length === 1 ? "" : "s"} · saved in this browser</p>
        <UnitToggle />
      </div>
      {error && <p className="rounded-md border border-destructive/40 px-3 py-2 text-sm text-destructive">Couldn&apos;t load latest prices. Showing your saved list.</p>}
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Commodity</TableHead>
              <TableHead>Market</TableHead>
              <TableHead className="text-right">Modal</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Min – Max</TableHead>
              <TableHead className="text-right">Change</TableHead>
              <TableHead className="hidden md:table-cell">Last reported</TableHead>
              <TableHead className="w-10"><span className="sr-only">Remove</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((i) => {
              const p = prices?.get(watchId(i));
              const href = `/market/${i.state}/${i.district}/${i.market}/${i.commodity}`;
              return (
                <TableRow key={watchId(i)}>
                  <TableCell className="py-2">
                    <Link href={href} className="font-medium hover:text-primary hover:underline">{p?.commodityName ?? i.commodityName}</Link>
                  </TableCell>
                  <TableCell className="py-2">
                    <span className="block">{p?.marketName ?? i.marketName}</span>
                    <span className="text-xs text-muted-foreground">{i.place}</span>
                  </TableCell>
                  {prices === null ? (
                    <TableCell colSpan={4}><Skeleton className="ml-auto h-4 w-32" /></TableCell>
                  ) : p ? (
                    <>
                      <TableCell className="text-right"><Price value={p.modal} className="font-semibold" /></TableCell>
                      <TableCell className="hidden text-right text-muted-foreground sm:table-cell"><Price value={p.min} /> – <Price value={p.max} /></TableCell>
                      <TableCell className="text-right"><Change pct={p.changePct} /></TableCell>
                      <TableCell className="hidden whitespace-nowrap md:table-cell">{formatDate(p.date)}</TableCell>
                    </>
                  ) : (
                    <TableCell colSpan={4} className="text-right text-sm text-muted-foreground">No data reported for this market yet</TableCell>
                  )}
                  <TableCell className="py-0">
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${i.commodityName} at ${i.marketName}`} onClick={() => remove(i)}>
                      <Trash2 className="size-4 text-muted-foreground" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
