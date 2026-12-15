/**
 * India's trade agreements in force, by partner (ISO3). Used to name the agreement under which a
 * destination may grant lower duty, and to seed the preferential certificate-of-origin rows of the
 * compliance checklist. Source: Department of Commerce / DGFT agreement lists (checked Dec 2026).
 * Keep in step with https://commerce.gov.in/international-trade/trade-agreements/ when agreements change.
 */
export type Agreement = { id: string; name: string; members: string[] };

const ASEAN = ["BRN", "KHM", "IDN", "LAO", "MYS", "MMR", "PHL", "SGP", "THA", "VNM"];

export const AGREEMENTS: Agreement[] = [
  { id: "aifta", name: "ASEAN–India FTA (AIFTA)", members: ASEAN },
  { id: "safta", name: "South Asian Free Trade Area (SAFTA)", members: ["AFG", "BGD", "BTN", "MDV", "NPL", "PAK", "LKA"] },
  { id: "isfta", name: "India–Sri Lanka FTA (ISFTA)", members: ["LKA"] },
  { id: "apta", name: "Asia-Pacific Trade Agreement (APTA)", members: ["BGD", "CHN", "KOR", "LAO", "MNG", "LKA"] },
  { id: "uae", name: "India–UAE CEPA", members: ["ARE"] },
  { id: "japan", name: "India–Japan CEPA", members: ["JPN"] },
  { id: "korea", name: "India–Korea CEPA", members: ["KOR"] },
  { id: "singapore", name: "India–Singapore CECA", members: ["SGP"] },
  { id: "malaysia", name: "India–Malaysia CECA", members: ["MYS"] },
  { id: "australia", name: "India–Australia ECTA", members: ["AUS"] },
  { id: "mauritius", name: "India–Mauritius CECPA", members: ["MUS"] },
  { id: "efta", name: "India–EFTA TEPA", members: ["CHE", "ISL", "LIE", "NOR"] },
  { id: "chile", name: "India–Chile PTA", members: ["CHL"] },
  { id: "mercosur", name: "India–MERCOSUR PTA", members: ["ARG", "BRA", "PRY", "URY"] },
];

/** Agreements India has with this country, most specific (bilateral) first. */
export function agreementsFor(iso3: string): Agreement[] {
  return AGREEMENTS.filter((a) => a.members.includes(iso3)).sort((a, b) => a.members.length - b.members.length);
}
