/**
 * Small, dependency-free product search: exact HS code prefix, then substring on names/keywords,
 * then a typo-tolerant fallback ("groundnot", "moongfali") using Dice similarity on letter pairs.
 */

export type Searchable = { code: string; name: string; keywords: string[] };

function bigrams(s: string): Map<string, number> {
  const m = new Map<string, number>();
  const t = ` ${s} `;
  for (let i = 0; i < t.length - 1; i++) {
    const g = t.slice(i, i + 2);
    m.set(g, (m.get(g) ?? 0) + 1);
  }
  return m;
}

/** Dice coefficient on character bigrams, 0..1. */
export function dice(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const A = bigrams(a), B = bigrams(b);
  let overlap = 0, total = 0;
  for (const [g, n] of A) { overlap += Math.min(n, B.get(g) ?? 0); total += n; }
  for (const n of B.values()) total += n;
  return (2 * overlap) / total;
}

const norm = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[;,()]/g, " ").replace(/\s+/g, " ").trim();

/** Score 0..3 for how well `q` matches a product. 0 = no match. */
export function scoreProduct(p: Searchable, rawQ: string): number {
  const q = norm(rawQ);
  if (!q) return 0;
  const digits = q.replace(/[\s.]/g, "");
  if (/^\d{2,6}$/.test(digits)) return p.code.startsWith(digits) ? (p.code === digits ? 3 : 2.5 - (p.code.length - digits.length) * 0.1) : 0;
  const words = [p.name, ...p.keywords].map(norm);
  const hay = words.join(" | ");
  const i = hay.indexOf(q);
  if (i >= 0) return /[\s|]/.test(hay[i - 1] ?? " ") ? 2 : 1.6;
  if (q.split(" ").every((w) => hay.includes(w))) return 1.2;
  // Typo tolerance: compare the query with each word and each phrase.
  if (q.length < 4) return 0;
  let best = 0;
  for (const w of words) {
    best = Math.max(best, dice(q, w));
    for (const part of w.split(" ")) if (part.length >= 4) best = Math.max(best, dice(q, part));
  }
  return best >= 0.55 ? best : 0;
}

export function searchProducts<T extends Searchable>(items: T[], q: string, limit = 8): T[] {
  const scored: [T, number][] = [];
  for (const x of items) {
    const s = scoreProduct(x, q);
    if (s > 0) scored.push([x, s]);
  }
  return scored.sort((a, b) => b[1] - a[1] || a[0].code.length - b[0].code.length || a[0].code.localeCompare(b[0].code))
    .slice(0, limit).map(([x]) => x);
}
