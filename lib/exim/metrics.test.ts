import { test } from "node:test";
import assert from "node:assert/strict";
import { cagr, latestCompleteYear, outlierKeys, rankOf, sharePct, unitValue } from "./metrics";

test("unitValue: value / net weight", () => {
  assert.equal(unitValue(874_445_045, 676_007_183), 874_445_045 / 676_007_183);
});

test("unitValue: falls back to quantity only when it is in kg", () => {
  assert.equal(unitValue(2_000, null, 1_000, "kg"), 2);
  assert.equal(unitValue(2_000, null, 1_000, "l"), null);
  assert.equal(unitValue(2_000, 0, 1_000, "kg"), 2);
});

test("unitValue: missing weight or junk results are null, never 0 or Infinity", () => {
  assert.equal(unitValue(1_000, null), null);
  assert.equal(unitValue(1_000, 0), null);
  assert.equal(unitValue(0, 100), null);
  assert.equal(unitValue(1_000_000, 1), null); // $1M per kg: reporting error
  assert.equal(unitValue(1, 1_000_000), null); // $0.000001 per kg
});

test("cagr", () => {
  assert.ok(Math.abs(cagr(100, 200, 5)! - 14.8698) < 1e-3);
  assert.equal(cagr(100, 100, 5), 0);
  assert.equal(cagr(0, 100, 5), null);
  assert.equal(cagr(100, null, 5), null);
  assert.equal(cagr(100, 200, 0), null);
});

test("sharePct", () => {
  assert.equal(sharePct(25, 100), 25);
  assert.equal(sharePct(null, 100), 0);
  assert.equal(sharePct(5, 0), null);
});

test("outlierKeys flags only clearly broken unit values", () => {
  const items = [1.1, 1.2, 1.3, 1.25, 1.15, 1.4, 140].map((uv, i) => ({ key: i, uv }));
  assert.deepEqual([...outlierKeys(items)], [6]);
  assert.equal(outlierKeys(items.slice(0, 4)).size, 0); // too few to judge
  assert.equal(outlierKeys([...items.slice(0, 6), { key: 9, uv: null }]).size, 0);
});

test("rankOf", () => {
  const items = [{ key: "A", value: 5 }, { key: "B", value: 9 }, { key: "C", value: 1 }];
  assert.equal(rankOf(items, "A"), 2);
  assert.equal(rankOf(items, "Z"), null);
});

test("latestCompleteYear skips a thin newest year", () => {
  assert.equal(latestCompleteYear(new Map([[2025, 40], [2024, 150], [2023, 155]])), 2024);
  assert.equal(latestCompleteYear(new Map([[2025, 120], [2024, 150]])), 2025);
  assert.equal(latestCompleteYear(new Map()), null);
});
