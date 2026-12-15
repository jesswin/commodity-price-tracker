/**
 * Picture and shelf (category) for each tracked 4-digit HS product, for the Export pages and the home
 * page. Pictures are the same Fluent Emoji set as the mandi pages (public/img/produce, MIT).
 */

export const HS_CATEGORIES = ["grains", "pulses", "veg", "fruit", "spices", "oils", "animal", "other"] as const;
export type HsCategory = (typeof HS_CATEGORIES)[number];

const IMAGE: Record<string, string> = {
  "0202": "cut-of-meat", "0303": "fish", "0306": "shrimp", "0407": "egg", "0409": "honey-pot",
  "0701": "potato", "0702": "tomato", "0703": "onion", "0709": "pea-pod", "0710": "ice", "0712": "garlic", "0713": "beans",
  "0801": "chestnut", "0802": "chestnut", "0803": "banana", "0804": "mango", "0805": "tangerine", "0806": "grapes",
  "0807": "melon", "0810": "red-apple",
  "0901": "hot-beverage", "0902": "teacup-without-handle", "0904": "hot-pepper", "0908": "herb", "0909": "herb", "0910": "ginger-root",
  "1001": "sheaf-of-rice", "1005": "ear-of-corn", "1006": "cooked-rice", "1007": "sheaf-of-rice", "1008": "sheaf-of-rice", "1101": "bread",
  "1201": "beans", "1202": "peanuts", "1205": "blossom", "1207": "seedling", "1211": "leafy-green", "1302": "pea-pod",
  "1508": "olive", "1512": "sunflower", "1515": "olive",
  "1701": "candy", "1703": "honey-pot", "2007": "jar", "2008": "jar", "2101": "hot-beverage",
  "2304": "beans", "2306": "seedling", "2401": "leaf-fluttering-in-wind", "5201": "white-flower",
};

export function hsCategory(code: string): HsCategory {
  const c4 = code.slice(0, 4), ch = code.slice(0, 2);
  if (c4 === "0713") return "pulses";
  if (["02", "03", "04"].includes(ch)) return "animal";
  if (ch === "07") return "veg";
  if (ch === "08" || c4 === "2007" || c4 === "2008") return "fruit";
  if (ch === "09" || c4 === "2101") return "spices";
  if (ch === "10" || ch === "11") return "grains";
  if ((ch === "12" && c4 !== "1211") || ch === "15" || c4 === "2304" || c4 === "2306") return "oils";
  return "other";
}

/** Picture name for /img/produce/<name>.png. */
export const hsImage = (code: string) => IMAGE[code.slice(0, 4)] ?? "seedling";

/**
 * A short label from an official HS description: the part after the chapter word ("Spices; cumin seeds, …"
 * → "Cumin seeds, …"). Nothing invented: the words are still the HS text.
 */
export function hsShortName(description: string): string {
  const i = description.indexOf("; ");
  const s = (i > 0 && i < 40 ? description.slice(i + 2) : description).trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}
