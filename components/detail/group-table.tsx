import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Price } from "@/components/price/price";
import { ProduceImage } from "@/components/price/produce-image";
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
    <ul className="divide-y overflow-hidden rounded-xl border bg-card" aria-label={caption}>
      {rows.map((r) => (
        <li key={r.key} className="group relative flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/50 sm:px-4">
          {r.produce && <ProduceImage slug={r.produce.slug} category={r.produce.category} size={40} className="size-9 sm:size-10" />}
          <div className="min-w-0 flex-1">
            <Link href={r.href} prefetch={false} className="block truncate font-medium after:absolute after:inset-0 group-hover:text-primary">
              {r.name}
            </Link>
            <p className="truncate text-xs text-muted-foreground">
              {[r.sub, t.p(t.m.common.marketsCount, r.markets)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <Price value={r.avgModal} className="block font-semibold" />
            <p className="text-xs whitespace-nowrap text-muted-foreground">
              <Price value={r.minPrice} /> – <Price value={r.maxPrice} />
            </p>
          </div>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground/60 group-hover:text-primary" aria-hidden />
        </li>
      ))}
    </ul>
  );
}
