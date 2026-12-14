import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PriceTrendChart } from "@/components/charts/price-trend-chart";
import { getCommodityBySlug, getHistory, getMarketBySlugs, getStateBySlug } from "@/lib/queries";
import type { PriceFilters } from "@/lib/queries-types";
import { getI18n } from "@/lib/i18n/server";

/** Price trend for the crop picked in the filter bar, in the chosen state (or market). */
export async function DashboardCharts({ filters }: { filters: PriceFilters }) {
  const { commodity, state, district, market } = filters;
  if (!commodity || !state) return null;
  const [t, c, history, s, mk] = await Promise.all([
    getI18n(),
    getCommodityBySlug(commodity),
    getHistory({ commodity, state, district, market: district ? market : undefined }, 365),
    getStateBySlug(state),
    district && market ? getMarketBySlugs(state, district, market) : null,
  ]);
  if (!c) return null;
  const { m } = t;
  const where = mk ? mk.market.name : s ? t.state(s.name) : m.common.india;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t.f(m.home.trendTitle, { commodity: t.commodity(c.name), place: where })}</CardTitle>
        <CardDescription>{mk ? m.home.trendMarket : m.home.trendAverage}</CardDescription>
      </CardHeader>
      <CardContent><PriceTrendChart points={history} /></CardContent>
    </Card>
  );
}
