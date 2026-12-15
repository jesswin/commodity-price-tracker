import { test } from "node:test";
import assert from "node:assert/strict";
import { formatMoney, inrRate, usdRate, type FxTable } from "./money";

const fx: FxTable = {
  latest: { INR: 92, EUR: 0.92, AED: 3.6725 },
  date: { INR: "2026-12-14", EUR: "2026-12-14", AED: "2026-12-15" },
  avg: { INR: { "2020": 74.1, "202003": 74.5 }, EUR: { "2020": 0.877 } },
};

test("usdRate: period average when known, else latest", () => {
  assert.deepEqual(usdRate(fx, "INR", 2020), { rate: 74.1, avg: true });
  assert.deepEqual(usdRate(fx, "INR", "202003"), { rate: 74.5, avg: true });
  assert.deepEqual(usdRate(fx, "INR", 2025), { rate: 92, avg: false });
  assert.deepEqual(usdRate(fx, "AED", 2020), { rate: 3.6725, avg: false });
  assert.deepEqual(usdRate(fx, "USD", 2020), { rate: 1, avg: false });
  assert.equal(usdRate(fx, "XXX", 2020), null);
});

test("inrRate: crosses through USD", () => {
  assert.equal(inrRate(fx, "INR"), 1);
  assert.equal(inrRate(fx, "USD"), 1 / 92);
  assert.equal(inrRate(fx, "EUR"), 0.92 / 92);
});

test("formatMoney: short forms per currency", () => {
  assert.equal(formatMoney(1.2e9, "USD"), "$1.2B");
  assert.equal(formatMoney(7.25e10, "INR"), "₹7,250\u00a0Cr"); // no-break space: "Cr" never wraps alone
  assert.equal(formatMoney(874e6, "EUR"), "€874M");
  assert.equal(formatMoney(1.29, "EUR", "unit"), "€1.29");
});
