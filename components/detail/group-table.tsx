import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Price } from "@/components/price/price";
import { ProduceTile } from "@/components/price/produce-image";
import { getI18n } from "@/lib/i18n/server";

export type GroupRow = {
  key: string; href: string; name: string; sub?: string; markets: number; avgModal: number; minPrice: number; maxPrice: number;
  /** Crop picture, for lists of commodities. */
  produce?: { slug: string; category: string };
};

/** Aggregates per commodity / state / market: average price and range across markets today, as a plain list. */
export async function GroupTable({ rows, caption }: { rows: GroupRow[]; nameLabel?: string; caption?: string }) {
  const t = await getI18n();
  return (
    <ul className="divide-y overflow-hidden rounded-2xl border bg-card" aria-label={caption}>
      {rows.map((r) => (
        <li key={r.key} className="group relative flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/50 sm:px-4">
          {r.produce ? <ProduceTile slug={r.produce.slug} category={r.produce.category} className="size-11" /> : (
            <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted font-display text-lg font-semibold text-muted-foreground">
              {[...r.name][0]}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <Link href={r.href} prefetch={false} className="block truncate font-semibold after:absolute after:inset-0 group-hover:underline underline-offset-4">
              {r.name}
            </Link>
            <p className="truncate text-xs text-muted-foreground">
              {[r.sub, t.p(t.m.common.marketsCount, r.markets)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <Price value={r.avgModal} className="block font-display text-lg leading-tight font-semibold" />
            <p className="text-xs whitespace-nowrap text-muted-foreground">
              <Price value={r.minPrice} /> – <Price value={r.maxPrice} />
            </p>
          </div>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground/60 group-hover:underline underline-offset-4" aria-hidden />
        </li>
      ))}
    </ul>
  );
}
