import { getRequestI18n } from "@/lib/i18n/request";
import { getSearchIndex } from "@/lib/queries";

/** States, markets and commodities for the ⌘K palette, with names in the reader's language. */
export async function GET() {
  const [index, t] = await Promise.all([getSearchIndex(), getRequestI18n()]);
  return Response.json(t.searchIndex(index), { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
}
