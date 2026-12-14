/** Trim, collapse whitespace, and title-case without breaking acronyms like "APMC". */
export function normalizeName(raw: string): string {
  const s = raw.replace(/\s+/g, " ").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").trim();
  if (!s) return s;
  const letters = s.replace(/[^A-Za-z]/g, "");
  const allUpper = letters.length > 4 && letters === letters.toUpperCase();
  // A fully upper-case string is lowered first; otherwise inner casing (e.g. "APMC") is kept.
  const base = allUpper ? s.toLowerCase() : s;
  return base
    .replace(/(^|[\s(/,\-])([a-z])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase())
    .replace(/\bApmc\b/g, "APMC")
    // Minor words stay lower-case mid-name: "Jammu and Kashmir", "Andaman and Nicobar".
    .replace(/(?<=\s)(And|Of|The)(?=\s)/g, (w) => w.toLowerCase());
}

/** URL slug: ASCII only, words joined by "-". "Kozhikode(Calicut)" -> "kozhikode-calicut". */
export function slugify(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** "14/12/2026" -> "2026-12-14"; returns null when not a real calendar date. */
export function parseArrivalDate(raw: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw.trim());
  if (!m) return null;
  const [, dd, mm, yyyy] = m;
  const d = new Date(Date.UTC(+yyyy, +mm - 1, +dd));
  if (d.getUTCFullYear() !== +yyyy || d.getUTCMonth() !== +mm - 1 || d.getUTCDate() !== +dd) return null;
  return `${yyyy}-${mm}-${dd}`;
}
