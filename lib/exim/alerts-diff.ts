/**
 * What an alert watch has "seen": the newest India monthly export period for the product, the newest
 * year the destination reported imports of it, and a fingerprint of the destination's latest tariffs.
 * Stored on the watch as last_period ("<month>|<year>") and last_tariff_sig.
 */
export type WatchState = { month: string | null; year: string | null; tariff: string | null };

export type AlertEvent =
  | { kind: "month"; period: string }
  | { kind: "year"; year: string }
  | { kind: "tariff"; year: string | null };

export const encodePeriod = (s: WatchState) => `${s.month ?? ""}|${s.year ?? ""}`;

export function decodePeriod(v: string | null): Pick<WatchState, "month" | "year"> | null {
  if (v === null) return null;
  const [month, year] = v.split("|");
  return { month: month || null, year: year || null };
}

/**
 * Changes worth an email. Only moves forward (a newer month or year), so a data correction that
 * removes the latest period never sends an alert. A tariff fingerprint change counts only when we had
 * one before: the first rates arriving for a country is not "a change".
 */
export function diffWatch(prev: { period: string | null; tariff: string | null }, cur: WatchState, tariffYear: string | null): AlertEvent[] {
  const before = decodePeriod(prev.period);
  if (!before) return []; // never checked: record the state, send nothing
  const events: AlertEvent[] = [];
  if (cur.month && (!before.month || cur.month > before.month)) events.push({ kind: "month", period: cur.month });
  if (cur.year && (!before.year || cur.year > before.year)) events.push({ kind: "year", year: cur.year });
  if (prev.tariff && cur.tariff && cur.tariff !== prev.tariff) events.push({ kind: "tariff", year: tariffYear });
  return events;
}
