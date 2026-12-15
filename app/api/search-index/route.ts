import { getRequestI18n } from "@/lib/i18n/request";
import { getSearchIndex } from "@/lib/queries";
import { getHsSearchIndex } from "@/lib/exim/queries";

/** States, markets, commodities and HS products for the ⌘K palette, with names in the reader's language. */
export async function GET() {
  const [index, products, t] = await Promise.all([getSearchIndex(), getHsSearchIndex().catch(() => []), getRequestI18n()]);
  return Response.json({ ...t.searchIndex(index), products }, { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
}
