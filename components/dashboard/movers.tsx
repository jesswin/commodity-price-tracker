import Link from "next/link";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Change } from "@/components/price/change";
import { Price } from "@/components/price/price";
import { formatDate } from "@/lib/format";
import { getMovers } from "@/lib/queries";
import type { PriceFilters, PriceRow } from "@/lib/queries-types";

function MoverList({ title, rows, icon: Icon, empty }: { title: string; rows: PriceRow[]; icon: typeof TrendingUp; empty: string }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base"><Icon className="size-4 text-muted-foreground" />{title}</CardTitle>
        <CardDescription>By modal price, vs previous reported day</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length ? (
          <ol className="divide-y">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/market/${r.stateSlug}/${r.districtSlug}/${r.marketSlug}/${r.commoditySlug}`}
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
  const { gainers, losers, date } = await getMovers(filters);
  const empty = `No earlier prices to compare with ${date ? formatDate(date) : "today"} yet. Changes appear once a second day of data is stored.`;
  if (!gainers.length && !losers.length) {
    return (
      <p className="flex items-center gap-2 rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
        <TrendingUp className="size-4 shrink-0" aria-hidden />
        Top gainers and losers: {empty}
      </p>
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <MoverList title="Top gainers" icon={TrendingUp} rows={gainers} empty="No prices rose compared with the previous reported day." />
      <MoverList title="Top losers" icon={TrendingDown} rows={losers} empty="No prices fell compared with the previous reported day." />
    </div>
  );
}
