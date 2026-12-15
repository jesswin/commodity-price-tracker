import { test } from "node:test";
import assert from "node:assert/strict";
import { computeProfit, type ProfitInput } from "./profit";

const base: ProfitInput = {
  buyInrPerQuintal: 6000, // ₹60/kg
  processingInrPerTonne: 5000,
  freightUsdPerTonne: 80,
  dutyPct: 10,
  payDuty: false,
  saleUsdPerKg: 1.2,
  usdInr: 80,
};
const close = (a: number | null, b: number) => assert.ok(a !== null && Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);

test("margin per tonne without duty (buyer pays)", () => {
  const r = computeProfit(base)!;
  close(r.revenueUsd, 1200);
  close(r.buyUsd, 750); // 60,000 ₹/t ÷ 80
  close(r.processingUsd, 62.5);
  close(r.dutyUsd, 0);
  close(r.marginUsd, 1200 - 750 - 62.5 - 80);
  close(r.marginInr, (1200 - 892.5) * 80);
  close(r.breakevenUsdPerKg, 0.8925);
});

test("exporter pays duty on the CIF value (DDP)", () => {
  const r = computeProfit({ ...base, payDuty: true })!;
  close(r.dutyUsd, 120);
  close(r.marginUsd, 1200 - 892.5 - 120);
  // breakeven: s·1000 = 892.5 + 0.1·s·1000  →  s = 0.99166…
  close(r.breakevenUsdPerKg, 892.5 / 900);
  // at the breakeven price the margin is zero
  close(computeProfit({ ...base, payDuty: true, saleUsdPerKg: r.breakevenUsdPerKg! })!.marginUsd, 0);
});

test("loss is negative, not hidden", () => {
  assert.ok(computeProfit({ ...base, saleUsdPerKg: 0.5 })!.marginUsd < 0);
});

test("invalid inputs give null", () => {
  assert.equal(computeProfit({ ...base, usdInr: 0 }), null);
  assert.equal(computeProfit({ ...base, buyInrPerQuintal: -1 }), null);
  assert.equal(computeProfit({ ...base, saleUsdPerKg: Number.NaN }), null);
  assert.equal(computeProfit({ ...base, payDuty: true, dutyPct: 100 })!.breakevenUsdPerKg, null);
});
