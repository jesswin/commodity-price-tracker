import { LineChart } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PriceTrendChart } from "@/components/charts/price-trend-chart";
import { StateComparisonChart } from "@/components/charts/state-comparison-chart";
import { getCommodityBySlug, getHistory, getMarketBySlugs, getStateBySlug, getStateGroups, getSummary } from "@/lib/queries";
import type { PriceFilters } from "@/lib/queries-types";
import { getI18n } from "@/lib/i18n/server";

/** Trend + state comparison for the commodity picked in the filter bar (narrowed by state/district/market). */
export async function DashboardCharts({ filters }: { filters: PriceFilters }) {
  const t = await getI18n();
  const { m } = t;
  if (!filters.commodity) {
    return (
      <p className="flex items-center gap-2 rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
        <LineChart className="size-4 shrink-0" aria-hidden />
        {m.home.pickCommodity}
      </p>
    );
  }
  const { commodity, state, district, market } = filters;
  const [c, history, states, s, mk, india] = await Promise.all([
    getCommodityBySlug(commodity),
    getHistory({ commodity, state, district: state ? district : undefined, market: state && district ? market : undefined }, 365),
    getStateGroups({ commodity, date: filters.date }),
    state ? getStateBySlug(state) : null,
    state && district && market ? getMarketBySlugs(state, district, market) : null,
    getSummary({ commodity, date: filters.date }),
  ]);
  if (!c) return null;
  const where = mk ? mk.market.name : s ? t.state(s.name) : m.common.india;
  const name = t.commodity(c.name);
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.f(m.home.trendTitle, { commodity: name, place: where })}</CardTitle>
          <CardDescription>{mk ? m.home.trendMarket : m.home.trendAverage}</CardDescription>
        </CardHeader>
        <CardContent><PriceTrendChart points={history} /></CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.f(m.home.byStateTitle, { commodity: name })}</CardTitle>
          <CardDescription>{t.p(m.home.statesReporting, states.length)}</CardDescription>
        </CardHeader>
        <CardContent>
          {states.length ? (
            <StateComparisonChart commoditySlug={c.slug} states={states.map((g) => ({ ...g, name: t.state(g.name) }))} overall={india.avgModal} highlight={state} />
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">{t.f(m.home.noStates, { commodity: name })}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
