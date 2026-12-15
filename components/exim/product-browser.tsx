"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { useI18n } from "@/components/i18n/i18n-provider";
import { Input } from "@/components/ui/input";
import { formatUSD, formatUSDShort } from "@/lib/format";
import { searchProducts } from "@/lib/exim/search";

export type ProductCard = {
  code: string; name: string; description: string; keywords: string[];
  worldImportsUsd: number | null; indiaExportsUsd: number | null; year: number | null; children: number;
};

/** Grid of tracked products with instant search by name, Hindi name or HS code. */
export function ProductBrowser({ items }: { items: ProductCard[] }) {
  const t = useI18n();
  const e = t.m.exim;
  const [q, setQ] = useState("");
  const query = useDeferredValue(q).trim();
  const shown = useMemo(() => (query ? searchProducts(items, query, items.length) : items), [items, query]);

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input value={q} onChange={(ev) => setQ(ev.target.value)} placeholder={e.searchPlaceholder} aria-label={e.searchPlaceholder}
          className="h-11 rounded-xl bg-card pl-9" />
      </div>
      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t.f(e.noMatch, { q: query })}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => (
            <li key={p.code}>
              <Link href={`/export/${p.code}`}
                className="flex h-full flex-col gap-3 rounded-2xl border bg-card p-4 transition-colors hover:border-foreground/30 hover:bg-accent/40">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-base leading-snug font-semibold">{p.name}</p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{p.description}</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs tabular-nums">{p.code}</span>
                </div>
                {p.worldImportsUsd || p.indiaExportsUsd ? (
                  <dl className="mt-auto grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-muted-foreground">{e.worldImports}{p.year ? `, ${p.year}` : ""}</dt>
                      <dd className="text-sm font-semibold tabular-nums" title={p.worldImportsUsd ? formatUSD(p.worldImportsUsd) : undefined}>
                        {p.worldImportsUsd ? formatUSDShort(p.worldImportsUsd) : "–"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">{e.indiaExports}{p.year ? `, ${p.year}` : ""}</dt>
                      <dd className="text-sm font-semibold tabular-nums" title={p.indiaExportsUsd ? formatUSD(p.indiaExportsUsd) : undefined}>
                        {p.indiaExportsUsd ? formatUSDShort(p.indiaExportsUsd) : "–"}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-auto text-xs text-muted-foreground">{e.noData}</p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
