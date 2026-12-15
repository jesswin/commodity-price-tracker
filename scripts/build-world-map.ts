/**
 * Builds public/geo/world.json: one pre-projected SVG path per country, keyed by ISO3, so the
 * Export pages can draw a choropleth without shipping a map library to the browser.
 * Run once (output is committed): npm run build:map
 *
 * Source: Natural Earth 1:110m via the world-atlas package (public domain).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import countries from "i18n-iso-countries";
import type { Topology, GeometryCollection } from "topojson-specification";

const require = createRequire(import.meta.url);
const topo = JSON.parse(readFileSync(require.resolve("world-atlas/countries-110m.json"), "utf8")) as Topology<{ countries: GeometryCollection<{ name: string }> }>;
const fc = feature(topo, topo.objects.countries);

const W = 960, H = 470;
const projection = geoNaturalEarth1().fitExtent([[4, 4], [W - 4, H - 4]], { type: "Sphere" });
const path = geoPath(projection);
const round = (d: string) => d.replace(/\d+\.\d+/g, (n) => (+n).toFixed(1));

// Territories without an ISO numeric id in Natural Earth.
const BY_NAME: Record<string, string> = { Kosovo: "XKX", "N. Cyprus": "CYP", Somaliland: "SOM" };

const out: { iso3: string; d: string }[] = [];
for (const f of fc.features) {
  if (f.properties?.name === "Antarctica") continue;
  const iso3 = (f.id !== undefined && countries.numericToAlpha3(String(f.id).padStart(3, "0"))) || BY_NAME[f.properties?.name ?? ""];
  const d = path(f);
  if (!iso3 || !d) { console.warn("skipped", f.id, f.properties?.name); continue; }
  out.push({ iso3, d: round(d) });
}
mkdirSync("public/geo", { recursive: true });
writeFileSync("public/geo/world.json", JSON.stringify({ width: W, height: H, countries: out }));
console.log(`public/geo/world.json: ${out.length} shapes`);
