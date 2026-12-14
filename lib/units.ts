export const UNITS = {
  quintal: { label: "₹/quintal", short: "qtl", factor: 1, decimals: 0 },
  kg: { label: "₹/kg", short: "kg", factor: 1 / 100, decimals: 2 },
  ton: { label: "₹/ton", short: "ton", factor: 10, decimals: 0 },
} as const;
export type Unit = keyof typeof UNITS;
export const UNIT_KEYS = Object.keys(UNITS) as Unit[];

/** Prices are stored in ₹ per quintal (100 kg). */
export function convertPrice(perQuintal: number, unit: Unit): number {
  return perQuintal * UNITS[unit].factor;
}
