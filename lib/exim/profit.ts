/**
 * Profit Calculator maths (pure; used by the client form and the tests). Everything is per tonne.
 *
 * Model: the exporter buys at the mandi, processes and packs in India, pays freight to the destination,
 * and sells at the price buyers there pay (CIF, i.e. landed before duty). If the exporter also pays the
 * import duty (DDP terms), duty is charged on that CIF value.
 */

export type ProfitInput = {
  /** Mandi price, ₹ per quintal (100 kg). */
  buyInrPerQuintal: number;
  /** Cleaning, grading, packing, local transport, ₹ per tonne. */
  processingInrPerTonne: number;
  /** Sea/air freight and insurance to the destination, USD per tonne. */
  freightUsdPerTonne: number;
  /** Import duty at the destination, %. */
  dutyPct: number;
  /** Whether the exporter pays the duty (DDP). Otherwise the buyer does. */
  payDuty: boolean;
  /** Expected sale price at the destination, USD per kg (CIF). */
  saleUsdPerKg: number;
  /** ₹ per US$. */
  usdInr: number;
};

export type ProfitResult = {
  revenueUsd: number;
  buyUsd: number;
  processingUsd: number;
  freightUsd: number;
  dutyUsd: number;
  costUsd: number;
  marginUsd: number;
  marginInr: number;
  /** Margin as % of revenue. */
  marginPct: number | null;
  /** The sale price (USD/kg) at which the margin is zero. null if duty ≥ 100%. */
  breakevenUsdPerKg: number | null;
};

const KG_PER_TONNE = 1000;
const QUINTALS_PER_TONNE = 10;

export function computeProfit(i: ProfitInput): ProfitResult | null {
  if (!(i.usdInr > 0) || [i.buyInrPerQuintal, i.processingInrPerTonne, i.freightUsdPerTonne, i.dutyPct, i.saleUsdPerKg].some((v) => !Number.isFinite(v) || v < 0)) return null;
  const duty = i.payDuty ? i.dutyPct / 100 : 0;
  const revenueUsd = i.saleUsdPerKg * KG_PER_TONNE;
  const buyUsd = (i.buyInrPerQuintal * QUINTALS_PER_TONNE) / i.usdInr;
  const processingUsd = i.processingInrPerTonne / i.usdInr;
  const freightUsd = i.freightUsdPerTonne;
  const dutyUsd = revenueUsd * duty;
  const costUsd = buyUsd + processingUsd + freightUsd + dutyUsd;
  const marginUsd = revenueUsd - costUsd;
  return {
    revenueUsd, buyUsd, processingUsd, freightUsd, dutyUsd, costUsd, marginUsd,
    marginInr: marginUsd * i.usdInr,
    marginPct: revenueUsd > 0 ? (marginUsd / revenueUsd) * 100 : null,
    breakevenUsdPerKg: duty < 1 ? (buyUsd + processingUsd + freightUsd) / (KG_PER_TONNE * (1 - duty)) : null,
  };
}

/** Query-string keys, so a calculation can be shared as a link. */
export const PROFIT_PARAMS = { buy: "buy", processing: "proc", freight: "freight", to: "to", duty: "duty", ddp: "ddp", sale: "sale" } as const;
