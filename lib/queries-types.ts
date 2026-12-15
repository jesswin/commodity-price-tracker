// Types and constants shared by server queries and client components.

export type Option = { slug: string; name: string };
export type FilterOptions = {
  states: Option[];
  districts: (Option & { state: string })[];
  markets: (Option & { state: string; district: string })[];
  commodities: (Option & { category: string })[];
};

export type PriceRow = {
  id: number;
  state: string;
  stateSlug: string;
  district: string;
  districtSlug: string;
  market: string;
  marketSlug: string;
  commodity: string;
  commoditySlug: string;
  category: string;
  variety: string;
  grade: string;
  date: string;
  min: number;
  max: number;
  modal: number;
  prevModal: number | null;
  prevDate: string | null;
  changePct: number | null;
};

export type PriceFilters = {
  date?: string;
  state?: string;
  district?: string;
  market?: string;
  commodity?: string;
  category?: string;
  q?: string;
};

export const SORTABLE = ["state", "district", "market", "commodity", "variety", "min", "modal", "max", "change", "date"] as const;
export type SortKey = (typeof SORTABLE)[number];

export type PriceQuery = PriceFilters & {
  sort?: SortKey;
  dir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
  /** Only rows that have a previous price to compare against (used for gainers/losers). */
  withChangeOnly?: boolean;
};


export type MarketRef = { state: Option; district: Option; market: Option };

export type PricePoint = { price: number; market: string; district: string; state: string; commodity: string };

export type Summary = {
  date: string | null;
  rows: number;
  markets: number;
  commodities: number;
  minPrice: number | null;
  maxPrice: number | null;
  avgModal: number | null;
  highest: PricePoint | null;
  lowest: PricePoint | null;
};

export type Group = Option & {
  markets: number;
  rows: number;
  avgModal: number;
  minPrice: number;
  maxPrice: number;
};

export type CommodityGroup = Group & { category: string };

export type MarketGroup = Group & { district: string; districtSlug: string; state: string; stateSlug: string };

export type HistoryPoint = { date: string; min: number; max: number; modal: number; varieties: number };

export type StateIndexRow = Option & { markets: number; commodities: number; rows: number };

export type CommodityIndexRow = Option & { category: string; markets: number; states: number };

export type MarketIndexRow = Option & {
  district: string; districtSlug: string; state: string; stateSlug: string; commodities: number;
  /** Up to four crops it reported on the latest day, its most distinctive first (for the card pictures). */
  top: { slug: string; category: string }[];
};

export type WatchKey = { state: string; district: string; market: string; commodity: string };

export type WatchPrice = WatchKey & {
  stateName: string; marketName: string; districtName: string; commodityName: string;
  date: string; min: number; max: number; modal: number; varieties: number; changePct: number | null;
};

export type SearchIndex = {
  /** `alt` is the English name when `name` is translated, so search matches either. */
  states: (Option & { alt?: string })[];
  markets: { slug: string; name: string; href: string; sub: string }[];
  commodities: (Option & { category: string; alt?: string })[];
  /** HS codes for the Export pages: "1202", "groundnut", "moongphali". */
  products?: { code: string; name: string; keywords: string[]; level: number; parent?: string | null }[];
  /** Countries India exports to: local name, plus English name, ISO codes and common short forms in `alt`. */
  countries?: { iso3: string; name: string; alt: string }[];
};
