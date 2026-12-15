/**
 * Pure trade maths, shared by queries and tests. No I/O here.
 */

/** Sanity bounds for agri/food unit values. Anything outside is a reporting error, not a price. */
export const UNIT_VALUE_BOUNDS = { min: 0.01, max: 2_000 } as const; // USD per kg

/**
 * Unit value in USD per kg: value ÷ net weight. Falls back to quantity only when the quantity is
 * itself in kg. Returns null when there's no usable weight, or the result is outside sane bounds.
 */
export function unitValue(valueUsd: number, netWeightKg: number | null, qty?: number | null, qtyUnit?: string | null): number | null {
  const kg = netWeightKg && netWeightKg > 0 ? netWeightKg : qtyUnit === "kg" && qty && qty > 0 ? qty : null;
  if (!kg || !(valueUsd > 0)) return null;
  const uv = valueUsd / kg;
  return uv >= UNIT_VALUE_BOUNDS.min && uv <= UNIT_VALUE_BOUNDS.max ? uv : null;
}

/** Compound annual growth rate in % between two values `years` apart. */
export function cagr(first: number | null | undefined, last: number | null | undefined, years: number): number | null {
  if (!first || !last || first <= 0 || last <= 0 || years <= 0) return null;
  return (Math.pow(last / first, 1 / years) - 1) * 100;
}

/** part ÷ whole in %, or null when the whole is missing. */
export function sharePct(part: number | null | undefined, whole: number | null | undefined): number | null {
  if (!whole || whole <= 0) return null;
  return ((part ?? 0) / whole) * 100;
}

function quantile(sorted: number[], q: number): number {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/**
 * Keys whose unit value is an outlier among its peers (same product and year). Uses Tukey fences
 * on log unit values (prices are skewed), k = 3 so only clearly broken numbers are flagged.
 * Needs at least 5 values; with fewer there is no reliable "normal" to compare against.
 */
export function outlierKeys<K>(items: { key: K; uv: number | null }[], k = 3): Set<K> {
  const vals = items.filter((i): i is { key: K; uv: number } => i.uv !== null && i.uv > 0);
  if (vals.length < 5) return new Set();
  const logs = vals.map((v) => Math.log(v.uv)).sort((a, b) => a - b);
  const q1 = quantile(logs, 0.25), q3 = quantile(logs, 0.75), iqr = q3 - q1;
  const lo = q1 - k * iqr, hi = q3 + k * iqr;
  return new Set(vals.filter((v) => { const l = Math.log(v.uv); return l < lo || l > hi; }).map((v) => v.key));
}

/** 1-based rank of `key` when items are sorted by value descending, or null if absent. */
export function rankOf<K>(items: { key: K; value: number }[], key: K): number | null {
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const i = sorted.findIndex((x) => x.key === key);
  return i === -1 ? null : i + 1;
}

/**
 * The latest year that is "complete enough": at least `ratio` of the reporters seen in the best
 * year so far. Recent years fill in slowly as countries report, so the newest year is often thin.
 */
export function latestCompleteYear(reportersByYear: Map<number, number>, ratio = 0.6): number | null {
  const years = [...reportersByYear.keys()].sort((a, b) => b - a);
  if (!years.length) return null;
  const best = Math.max(...reportersByYear.values());
  return years.find((y) => (reportersByYear.get(y) ?? 0) >= best * ratio) ?? years[0];
}
