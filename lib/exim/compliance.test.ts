import { test } from "node:test";
import assert from "node:assert/strict";
import { COMPLIANCE_SEED, matchCompliance } from "./compliance-seed";

const rows = COMPLIANCE_SEED.map((r, i) => ({ ...r, id: i }));
const names = (hs: string, iso3: string | null) => matchCompliance(rows, hs, iso3).map((r) => r.docName);

test("every product gets the general documents", () => {
  const n = names("5201", null);
  assert.ok(n.includes("Importer Exporter Code (IEC)"));
  assert.ok(n.includes("Shipping bill"));
  assert.ok(!n.includes("FSSAI central licence"), "cotton is not food");
});

test("spices get the Spices Board registration, FSSAI and phytosanitary certificate", () => {
  const n = names("090411", null);
  assert.ok(n.includes("Certificate of Registration as Exporter of Spices (CRES)"));
  assert.ok(n.includes("FSSAI central licence"));
  assert.ok(n.includes("Phytosanitary certificate"));
  assert.ok(!n.includes("Registration as seafood exporter"));
});

test("destination rows only appear for that destination", () => {
  assert.ok(names("1202", "USA").includes("US FDA food facility registration and prior notice"));
  assert.ok(!names("1202", "DEU").includes("US FDA food facility registration and prior notice"));
  assert.ok(names("1202", "ARE").some((d) => d.includes("India–UAE CEPA")));
  assert.ok(!names("1202", null).some((d) => d.startsWith("Preferential")));
});

test("an HS4 page picks up rows keyed on its 6-digit codes, once each", () => {
  const n = names("2101", null);
  assert.equal(n.filter((d) => d === "Coffee exporter registration").length, 1);
});

test("general rows come first", () => {
  assert.equal(names("1006", null)[0], "Importer Exporter Code (IEC)");
});

test("seed rows are unique on (prefix, country, document)", () => {
  const keys = COMPLIANCE_SEED.map((r) => `${r.hsPrefix}|${r.countryIso3}|${r.docName}`);
  assert.equal(new Set(keys).size, keys.length);
});

test("every link is http(s)", () => {
  for (const r of COMPLIANCE_SEED) if (r.link) assert.match(r.link, /^https?:\/\//);
});
