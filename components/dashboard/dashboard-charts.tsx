import { LineChart } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PriceTrendChart } from "@/components/charts/price-trend-chart";
import { StateComparisonChart } from "@/components/charts/state-comparison-chart";
import { getCommodityBySlug, getHistory, getMarketBySlugs, getStateBySlug, getStateGroups } from "@/lib/queries";
import type { PriceFilters } from "@/lib/queries-types";

/** Trend + state comparison for the commodity picked in the filter bar (narrowed by state/district/market). */
export async function DashboardCharts({ filters }: { filters: PriceFilters }) {
  if (!filters.commodity) {
    return (
      <p className="flex items-center gap-2 rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
        <LineChart className="size-4 shrink-0" aria-hidden />
        Pick a commodity (and optionally a market) to see its price trend and how states compare.
      </p>
    );
  }
  const { commodity, state, district, market } = filters;
  const [c, history, states, s, m] = await Promise.all([
    getCommodityBySlug(commodity),
    getHistory({ commodity, state, district: state ? district : undefined, market: state && district ? market : undefined }, 365),
    getStateGroups({ commodity, date: filters.date }),
    state ? getStateBySlug(state) : null,
    state && district && market ? getMarketBySlugs(state, district, market) : null,
  ]);
  if (!c) return null;
  const where = m ? m.market.name : s ? s.name : "India";
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{c.name} price trend · {where}</CardTitle>
          <CardDescription>{m ? "This market" : "Average across reporting markets"}, from our daily snapshots</CardDescription>
        </CardHeader>
        <CardContent><PriceTrendChart points={history} /></CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{c.name} by state</CardTitle>
          <CardDescription>{states.length} state{states.length === 1 ? "" : "s"} reporting</CardDescription>
        </CardHeader>
        <CardContent>
          {states.length ? (
            <StateComparisonChart commoditySlug={c.slug} states={states} />
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">No state reported {c.name} on this date.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
