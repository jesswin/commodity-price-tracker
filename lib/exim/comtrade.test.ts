import { test } from "node:test";
import assert from "node:assert/strict";
import { buildUrl, parseRecords } from "./comtrade";

// Trimmed from a real preview response (India → World, groundnuts, 2023).
const base = {
  typeCode: "C", freqCode: "A", refPeriodId: 20230101, refYear: 2023, refMonth: 52, period: "2023",
  reporterCode: 699, flowCode: "X", partnerCode: 0, partner2Code: 0, classificationCode: "H6", cmdCode: "1202",
  customsCode: "C00", mosCode: "0", motCode: 0, qtyUnitCode: 8, qty: 676007183.0, altQtyUnitCode: 8,
  netWgt: 676007183.0, grossWgt: 0.0, cifvalue: null, fobvalue: 874445045.529, primaryValue: 874445045.529,
};

test("parseRecords: maps a real record", () => {
  const { rows, invalid } = parseRecords([base]);
  assert.equal(invalid, 0);
  assert.deepEqual(rows[0], {
    reporterCode: 699, partnerCode: 0, hsCode: "1202", flow: "export", freq: "A", period: "2023",
    valueUsd: 874445045.529, qty: 676007183, qtyUnit: "kg", netWeightKg: 676007183,
  });
});

test("parseRecords: imports and monthly periods", () => {
  const { rows } = parseRecords([{ ...base, flowCode: "M", freqCode: "M", period: 202401 }]);
  assert.equal(rows[0].flow, "import");
  assert.equal(rows[0].freq, "M");
  assert.equal(rows[0].period, "202401");
});

test("parseRecords: zero or missing quantities become null, not 0", () => {
  const { rows } = parseRecords([{ ...base, qty: 0, netWgt: 0 }, { ...base, qtyUnitCode: -1, qty: 5, netWgt: null }]);
  assert.equal(rows[0].qty, null);
  assert.equal(rows[0].netWeightKg, null);
  assert.equal(rows[1].qty, null);
  assert.equal(rows[1].qtyUnit, null);
});

test("parseRecords: uses kg quantity when net weight is missing", () => {
  const { rows } = parseRecords([{ ...base, netWgt: null, qty: 1000 }]);
  assert.equal(rows[0].netWeightKg, 1000);
});

test("parseRecords: non-kg units keep their label and don't fill net weight", () => {
  const units = new Map([[5, "u"]]);
  const { rows } = parseRecords([{ ...base, qtyUnitCode: 5, qty: 12, netWgt: null }], units);
  assert.equal(rows[0].qtyUnit, "u");
  assert.equal(rows[0].netWeightKg, null);
});

test("parseRecords: drops non-totals, bad values and malformed rows", () => {
  const { rows, invalid } = parseRecords([
    { ...base, motCode: 2100 },
    { ...base, customsCode: "C01" },
    { ...base, partner2Code: 156 },
    { ...base, primaryValue: 0 },
    { ...base, flowCode: "RX" },
    { nonsense: true },
  ]);
  assert.equal(rows.length, 0);
  assert.equal(invalid, 6);
});

test("buildUrl: asks for totals only and the right endpoint per mode", () => {
  const q = { freq: "A" as const, flow: "M" as const, partners: [0], hs: ["1202", "1508"], periods: ["2023"] };
  const keyed = buildUrl(q, "keyed");
  assert.equal(keyed.origin + keyed.pathname, "https://comtradeapi.un.org/data/v1/get/C/A/HS");
  assert.equal(keyed.searchParams.get("customsCode"), "C00");
  assert.equal(keyed.searchParams.get("motCode"), "0");
  assert.equal(keyed.searchParams.get("partner2Code"), "0");
  assert.equal(keyed.searchParams.get("cmdCode"), "1202,1508");
  assert.equal(keyed.searchParams.get("maxRecords"), "100000");
  assert.equal(keyed.searchParams.has("reporterCode"), false); // all reporters
  const preview = buildUrl(q, "preview");
  assert.ok(preview.pathname.startsWith("/public/v1/preview/C/A/HS"));
  assert.equal(preview.searchParams.has("maxRecords"), false);
});
