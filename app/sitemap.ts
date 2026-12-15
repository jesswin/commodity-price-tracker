import type { MetadataRoute } from "next";
import { getSitemapPaths } from "@/lib/queries";
import { getCountryIndex, getHsIndex } from "@/lib/exim/queries";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [p, hs, countries] = await Promise.all([
    getSitemapPaths(), getHsIndex().catch(() => []), getCountryIndex().then((c) => c.countries).catch(() => []),
  ]);
  const lastModified = "latest" in p && p.latest ? new Date(`${p.latest}T00:00:00Z`) : undefined;
  const entry = (path: string, priority: number): MetadataRoute.Sitemap[number] => ({
    url: `${SITE_URL}${path}`, lastModified, changeFrequency: "daily", priority,
  });
  return [
    entry("/", 1),
    ...["/states", "/commodities", "/markets", "/export", "/export/countries"].map((x) => entry(x, 0.8)),
    ...hs.flatMap((x) => [entry(`/export/${x.code}`, 0.6), entry(`/export/${x.code}/importers`, 0.6), entry(`/export/${x.code}/profit`, 0.4)]),
    ...countries.map((c) => entry(`/export/country/${c.iso3}`, 0.5)),
    ...p.states.map((x) => entry(x, 0.8)),
    ...p.commodities.map((x) => entry(x, 0.8)),
    ...p.stateCommodities.map((x) => entry(x, 0.7)),
    ...p.markets.map((x) => entry(x, 0.6)),
    ...p.marketCommodities.map((x) => entry(x, 0.5)),
  ];
}
