import { CATEGORIES } from "./categories";
import { SORTABLE, type PriceQuery, type SortKey } from "./queries-types";

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
const SLUG = /^[a-z0-9-]{1,120}$/;
const slug = (v: string | string[] | undefined) => {
  const s = one(v);
  return s && SLUG.test(s) ? s : undefined;
};

/** Validates untrusted URL params into a PriceQuery (unknown values are dropped). */
export function parsePriceQuery(sp: Raw): PriceQuery {
  const date = one(sp.date);
  const category = one(sp.category);
  const sort = one(sp.sort);
  const page = Number(one(sp.page));
  const pageSize = Number(one(sp.size));
  return {
    date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined,
    state: slug(sp.state),
    district: slug(sp.district),
    market: slug(sp.market),
    commodity: slug(sp.commodity),
    category: category && (CATEGORIES as readonly string[]).includes(category) ? category : undefined,
    q: one(sp.q)?.slice(0, 80),
    sort: sort && (SORTABLE as readonly string[]).includes(sort) ? (sort as SortKey) : undefined,
    dir: one(sp.dir) === "desc" ? "desc" : one(sp.dir) === "asc" ? "asc" : undefined,
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: [25, 50, 100].includes(pageSize) ? pageSize : 50,
  };
}

/** Table-only params for pages whose filters come from the path (state, market, commodity…). */
export function parseTableQuery(sp: Raw): PriceQuery {
  const { date, q, sort, dir, page, pageSize } = parsePriceQuery(sp);
  return { date, q, sort, dir, page, pageSize };
}
