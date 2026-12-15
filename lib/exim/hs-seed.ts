/**
 * Phase 1 seed scope: ~50 high-volume Indian food & agri exports at HS 4-digit level. Their 6-digit
 * children and the official descriptions come from Comtrade's HS reference file at seed time.
 *
 * - name: short plain-language name shown in the UI
 * - keywords: what people type (English and common Hindi names, romanised and Devanagari)
 * - mandi: slugs of the matching mandi (AGMARKNET) commodities; the first is the primary link
 */
export type HsSeed = { code: string; name: string; keywords: string[]; mandi?: string[] };

export const HS_SEED: HsSeed[] = [
  { code: "0202", name: "Frozen bovine meat (buffalo meat)", keywords: ["buffalo meat", "carabeef", "frozen meat", "bade ka gosht"] },
  { code: "0303", name: "Frozen fish", keywords: ["fish", "frozen fish", "machli", "मछली"], mandi: ["fish"] },
  { code: "0306", name: "Shrimp and other crustaceans", keywords: ["shrimp", "prawn", "jhinga", "झींगा", "crab", "lobster"] },
  { code: "0407", name: "Eggs in shell", keywords: ["eggs", "anda", "अंडा"] },
  { code: "0409", name: "Natural honey", keywords: ["honey", "shahad", "शहद"] },
  { code: "0701", name: "Potatoes", keywords: ["potato", "aloo", "आलू"], mandi: ["potato"] },
  { code: "0702", name: "Tomatoes", keywords: ["tomato", "tamatar", "टमाटर"], mandi: ["tomato"] },
  { code: "0703", name: "Onions and garlic", keywords: ["onion", "pyaz", "pyaaz", "प्याज", "garlic", "lahsun", "लहसुन", "shallot"], mandi: ["onion", "garlic"] },
  { code: "0709", name: "Other fresh vegetables (okra, green chilli…)", keywords: ["okra", "bhindi", "भिंडी", "green chilli", "hari mirch", "vegetables"], mandi: ["bhindi-ladies-finger", "green-chilli"] },
  { code: "0710", name: "Frozen vegetables", keywords: ["frozen vegetables", "frozen peas"] },
  { code: "0712", name: "Dried vegetables (dehydrated onion…)", keywords: ["dehydrated onion", "dried vegetables", "onion powder"] },
  { code: "0713", name: "Dried pulses", keywords: ["pulses", "dal", "दाल", "chana", "chickpea", "lentil", "masoor", "moong", "urad", "tur", "arhar", "rajma"], mandi: ["bengal-gram-gram-whole", "lentil-masur-whole", "green-gram-moong-whole", "black-gram-urd-beans-whole", "red-gram-arhar-tur-whole", "kabuli-chana-chickpeas-white"] },
  { code: "0801", name: "Cashew nuts and coconuts", keywords: ["cashew", "kaju", "काजू", "coconut", "nariyal", "नारियल"], mandi: ["cashewnuts", "coconut"] },
  { code: "0802", name: "Other nuts (almonds, walnuts, areca)", keywords: ["almond", "badam", "बादाम", "walnut", "akhrot", "areca", "supari", "सुपारी"], mandi: ["arecanut-betelnut-supari"] },
  { code: "0803", name: "Bananas", keywords: ["banana", "kela", "केला", "plantain"], mandi: ["banana", "banana-green"] },
  { code: "0804", name: "Mangoes, dates, figs and guavas", keywords: ["mango", "aam", "आम", "guava", "amrood", "dates", "khajoor", "fig", "anjeer"], mandi: ["mango", "guava"] },
  { code: "0805", name: "Citrus fruit", keywords: ["orange", "santra", "संतरा", "lemon", "nimbu", "नींबू", "kinnow", "citrus", "mosambi"], mandi: ["orange", "lemon", "kinnow"] },
  { code: "0806", name: "Grapes", keywords: ["grapes", "angoor", "अंगूर", "raisins", "kishmish"], mandi: ["grapes"] },
  { code: "0807", name: "Melons and papayas", keywords: ["watermelon", "tarbooz", "तरबूज", "papaya", "papita", "पपीता", "melon", "kharbooja"], mandi: ["water-melon", "papaya"] },
  { code: "0810", name: "Other fresh fruit (pomegranate…)", keywords: ["pomegranate", "anar", "अनार", "fresh fruit"], mandi: ["pomegranate"] },
  { code: "0901", name: "Coffee", keywords: ["coffee", "कॉफी"], mandi: ["coffee"] },
  { code: "0902", name: "Tea", keywords: ["tea", "chai", "चाय"] },
  { code: "0904", name: "Pepper and chillies", keywords: ["black pepper", "kali mirch", "काली मिर्च", "chilli", "red chilli", "lal mirch", "लाल मिर्च", "mirch"], mandi: ["dry-chillies", "black-pepper", "chili-red"] },
  { code: "0908", name: "Cardamom, nutmeg and mace", keywords: ["cardamom", "elaichi", "इलायची", "nutmeg", "jaiphal"] },
  { code: "0909", name: "Cumin, coriander, fennel seeds", keywords: ["cumin", "jeera", "जीरा", "coriander", "dhania", "धनिया", "fennel", "saunf", "सौंफ", "seed spices"], mandi: ["cummin-seed-jeera", "corriander-seed"] },
  { code: "0910", name: "Turmeric, ginger and other spices", keywords: ["turmeric", "haldi", "हल्दी", "ginger", "adrak", "अदरक", "saunth", "spices"], mandi: ["turmeric", "ginger-dry"] },
  { code: "1001", name: "Wheat", keywords: ["wheat", "gehun", "gehu", "गेहूं"], mandi: ["wheat"] },
  { code: "1005", name: "Maize", keywords: ["maize", "corn", "makka", "मक्का"], mandi: ["maize"] },
  { code: "1006", name: "Rice", keywords: ["rice", "chawal", "चावल", "basmati", "paddy", "dhan", "धान"], mandi: ["rice", "paddy-basmati", "paddy-common"] },
  { code: "1007", name: "Grain sorghum (jowar)", keywords: ["sorghum", "jowar", "ज्वार"], mandi: ["jowar-sorghum"] },
  { code: "1008", name: "Millets and other cereals", keywords: ["millet", "bajra", "बाजरा", "ragi", "रागी", "buckwheat"], mandi: ["bajra-pearl-millet-cumbu", "ragi-finger-millet", "millets"] },
  { code: "1101", name: "Wheat flour", keywords: ["atta", "आटा", "wheat flour", "maida"] },
  { code: "1201", name: "Soya beans", keywords: ["soybean", "soya", "सोयाबीन"], mandi: ["soyabean"] },
  { code: "1202", name: "Groundnuts", keywords: ["groundnut", "peanut", "moongphali", "mungfali", "मूंगफली"], mandi: ["groundnut", "groundnut-pods-raw", "ground-nut-seed"] },
  { code: "1205", name: "Rapeseed and mustard seed", keywords: ["rapeseed", "mustard", "sarson", "सरसों", "colza"], mandi: ["mustard", "indian-colza-sarson"] },
  { code: "1207", name: "Other oilseeds (sesame, castor, niger…)", keywords: ["sesame", "til", "तिल", "castor", "arandi", "niger seed", "oilseeds"], mandi: ["sesamum-sesame-gingelly-til", "castor-seed", "niger-seed-ramtil"] },
  { code: "1211", name: "Medicinal plants (psyllium…)", keywords: ["psyllium", "isabgol", "isabgul", "ईसबगोल", "medicinal plants", "herbs"], mandi: ["isabgul-psyllium"] },
  { code: "1302", name: "Plant extracts and guar gum", keywords: ["guar gum", "guar", "ग्वार", "plant extract", "mucilage"], mandi: ["guar-seed-cluster-beans-seed"] },
  { code: "1508", name: "Groundnut oil", keywords: ["groundnut oil", "peanut oil", "moongphali tel", "मूंगफली तेल"] },
  { code: "1512", name: "Sunflower and safflower oil", keywords: ["sunflower oil", "safflower oil", "surajmukhi tel"] },
  { code: "1515", name: "Other vegetable oils (castor, sesame…)", keywords: ["castor oil", "sesame oil", "til tel", "vegetable oil"] },
  { code: "1701", name: "Cane sugar", keywords: ["sugar", "cheeni", "चीनी", "shakkar", "jaggery", "gur"], mandi: ["gur-jaggery"] },
  { code: "1703", name: "Molasses", keywords: ["molasses", "sheera", "शीरा"] },
  { code: "2007", name: "Jams and fruit pulp (mango pulp…)", keywords: ["mango pulp", "fruit pulp", "jam"] },
  { code: "2008", name: "Prepared fruit and nuts", keywords: ["roasted peanuts", "prepared nuts", "preserved fruit"] },
  { code: "2101", name: "Coffee and tea extracts (instant coffee)", keywords: ["instant coffee", "coffee extract", "tea extract"] },
  { code: "2304", name: "Soybean meal", keywords: ["soymeal", "soybean meal", "soya doc", "oilcake"] },
  { code: "2306", name: "Other oilcake (groundnut, rapeseed…)", keywords: ["oilcake", "khal", "खली", "de-oiled cake", "rapeseed meal", "groundnut cake"] },
  { code: "2401", name: "Unmanufactured tobacco", keywords: ["tobacco", "tambaku", "तंबाकू"], mandi: ["tobacco"] },
  { code: "5201", name: "Raw cotton", keywords: ["cotton", "kapas", "कपास", "rui"], mandi: ["cotton"] },
];

/**
 * Mandi commodities that match one 6-digit code exactly, so their export link goes to that code
 * rather than the whole 4-digit heading (0703 is onions, shallots, garlic and leeks together).
 */
export const MANDI_HS6: Record<string, string> = {
  onion: "070310",
  garlic: "070320",
};

/** The mandi commodities behind an HS code: the exact 6-digit match if there is one, else the heading's list. */
export function mandiFor(hs: string): string[] {
  const exact = Object.entries(MANDI_HS6).filter(([, code]) => code === hs).map(([slug]) => slug);
  return exact.length ? exact : HS_SEED.find((s) => s.code === hs.slice(0, 4))?.mandi ?? [];
}
