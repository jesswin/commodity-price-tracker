import { getRequestI18n } from "@/lib/i18n/request";
import { getSearchIndex } from "@/lib/queries";
import { getCountryIndex, getHsSearchIndex } from "@/lib/exim/queries";
import { hsShortName } from "@/lib/exim/hs-visual";
import { countryName } from "@/lib/exim/names";

/** Short forms traders type. */
const ALIASES: Record<string, string> = {
  ARE: "UAE Emirates Dubai Abu Dhabi", USA: "US America United States", GBR: "UK Britain England", KOR: "South Korea",
  SAU: "KSA Saudi", NLD: "Holland", RUS: "Russia", VNM: "Vietnam", IRN: "Iran", CHN: "PRC", HKG: "Hong Kong", TWN: "Taiwan",
  BGD: "Bangladesh", LKA: "Sri Lanka Ceylon", NPL: "Nepal", MYS: "Malaysia", IDN: "Indonesia", DEU: "Germany",
};

/** States, markets, commodities, HS products (4- and 6-digit) and export countries for the search box, in the reader's language. */
export async function GET() {
  const [index, hs, { countries }, t] = await Promise.all([
    getSearchIndex(), getHsSearchIndex().catch(() => []), getCountryIndex().catch(() => ({ countries: [] })), getRequestI18n(),
  ]);
  const products = hs.map((p) => ({
    code: p.code, level: p.level, keywords: p.keywords,
    name: p.level === 6 ? hsShortName(p.description) : p.name,
    parent: p.level === 6 ? p.parent : null,
  }));
  const list = countries.map((c) => ({
    iso3: c.iso3,
    name: countryName(t.locale, c.iso2, c.name),
    alt: [c.name, c.iso3, c.iso2, ALIASES[c.iso3]].filter(Boolean).join(" "),
  }));
  return Response.json({ ...t.searchIndex(index), products, countries: list }, { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
}
