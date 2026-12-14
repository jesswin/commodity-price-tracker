import { z } from "zod";
import { getRequestI18n } from "@/lib/i18n/request";
import { getWatchlistPrices } from "@/lib/queries";

const slug = z.string().regex(/^[a-z0-9-]{1,120}$/);
const Body = z.object({
  items: z.array(z.object({ state: slug, district: slug, market: slug, commodity: slug })).max(100),
});

/** Latest prices for the caller's watchlist (the list itself lives in their browser). */
export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid watchlist" }, { status: 400 });
  const [prices, t] = await Promise.all([getWatchlistPrices(parsed.data.items), getRequestI18n()]);
  return Response.json({
    prices: prices.map((p) => ({ ...p, commodityName: t.commodity(p.commodityName), stateName: t.state(p.stateName) })),
  });
}
