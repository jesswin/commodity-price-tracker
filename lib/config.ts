// Single source of truth for data.gov.in resource IDs.
export const DATA_GOV_BASE_URL = "https://api.data.gov.in/resource";

export const RESOURCES = {
  // "Current Daily Price of Various Commodities from Various Markets (Mandi)"
  currentDaily: "9ef84268-d588-465a-a308-a864a43d0070",
  // "Variety-wise Daily Market Prices Data of Commodity" (fallback, filled in if needed)
  varietyWise: "",
} as const;

export const ACTIVE_RESOURCE_ID: string =
  process.env.DATA_GOV_RESOURCE_ID || RESOURCES.currentDaily;
