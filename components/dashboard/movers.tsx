import Link from "next/link";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Change } from "@/components/price/change";
import { Price } from "@/components/price/price";
import { ProduceTile } from "@/components/price/produce-image";
import { getI18n } from "@/lib/i18n/server";
import { getMovers } from "@/lib/queries";
import type { PriceFilters, PriceRow } from "@/lib/queries-types";

function MoverList({ title, rows, icon: Icon, empty, description }: { title: string; rows: PriceRow[]; icon: typeof TrendingUp; empty: string; description: string }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base"><Icon className="size-4 text-muted-foreground" />{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length ? (
          <ol className="divide-y">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
                <ProduceTile slug={r.commoditySlug} category={r.category} className="size-10 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/market/${r.stateSlug}/${r.districtSlug}/${r.marketSlug}/${r.commoditySlug}`}
                    prefetch={false}
                    className="block truncate font-medium hover:text-primary hover:underline"
                  >
                    {r.commodity}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">{r.market}, {r.state}</p>
                </div>
                <div className="text-right">
                  <Price value={r.modal} className="block font-medium" />
                  <Change pct={r.changePct} className="text-xs" />
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>
        )}
      </CardContent>
    </Card>
  );
}

export async function Movers({ filters }: { filters: PriceFilters }) {
  const [{ gainers, losers }, t] = await Promise.all([getMovers(filters), getI18n()]);
  const { m } = t;
  // No second day stored yet: say nothing rather than show an empty box.
  if (!gainers.length && !losers.length) return null;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <MoverList title={m.movers.gainers} description={m.movers.description} icon={TrendingUp} rows={t.rows(gainers)} empty={m.movers.noneRose} />
      <MoverList title={m.movers.losers} description={m.movers.description} icon={TrendingDown} rows={t.rows(losers)} empty={m.movers.noneFell} />
    </div>
  );
}
