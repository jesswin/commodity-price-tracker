// Picture for each commodity: 3D illustrations from Microsoft's Fluent Emoji (MIT, see public/img/produce/LICENSE-*).
// Commodities without a close match use their category's picture, so a new AGMARKNET commodity always has one.

const BY_SLUG: Record<string, string> = {};
const add = (image: string, slugs: string[]) => slugs.forEach((s) => (BY_SLUG[s] = image));

add("onion", ["onion", "onion-green"]);
add("garlic", ["garlic"]);
add("tomato", ["tomato"]);
add("potato", ["potato"]);
add("carrot", ["carrot", "raddish", "beetroot", "turnip"]);
add("ear-of-corn", ["maize", "sweet-corn", "baby-corn"]);
add("hot-pepper", ["green-chilli", "dry-chillies", "chili-red", "chilly-capsicum"]);
add("bell-pepper", ["capsicum"]);
add("cucumber", [
  "cucumbar-kheera", "long-melon-kakri", "wild-cucumber", "bitter-gourd", "bottle-gourd", "ridgeguard-tori", "snakeguard",
  "sponge-gourd", "pointed-gourd-parval", "little-gourd-kundru", "thondekai", "kakada", "chow-chow", "seemebadnekai",
  "squash-chappal-kadoo", "chhappan-kaddu",
]);
add("melon", ["karbuja-musk-melon", "ashgourd", "pumpkin", "white-pumpkin", "sweet-pumpkin", "tinda"]);
add("eggplant", ["brinjal"]);
add("broccoli", ["cauliflower", "knool-khol"]);
add("leafy-green", [
  "cabbage", "spinach", "leafy-vegetable", "amaranthus", "amranthas-red", "methi-leaves", "coriander-leaves",
  "other-green-and-fresh-vegetables", "betal-leaves", "drumstick",
]);
add("herb", ["mint-pudina", "corriander-seed", "cummin-seed-jeera", "ajwan", "methi-seeds", "suva-dill-seed", "soanf", "kalonji"]);
add("mushroom", ["mushroom"]);
add("roasted-sweet-potato", ["sweet-potato", "yam", "yam-ratalu", "colacasia", "elephant-yam-suran-amorphophallus", "tapioca", "coleus"]);
add("ginger-root", ["ginger-green", "ginger-dry", "turmeric", "turmeric-raw"]);
add("pea-pod", [
  "green-peas", "peas-wet", "pea-pod-pea-cod", "beans", "french-beans-frasbean", "cluster-beans", "guar", "cowpea-veg", "sem",
  "indian-beans-seam", "bunch-beans", "duster-beans", "surat-beans-papadi", "green-avare-w", "chapparad-avare",
  "pegeon-pea-arhar-fali", "thogrikai", "bhindi-ladies-finger", "ladies-finger",
]);
add("peanuts", ["groundnut", "ground-nut-seed", "groundnut-pods-raw", "groundnut-split"]);
add("coconut", ["coconut", "copra", "coconut-seed", "tender-coconut", "coconut-oil"]);
add("mango", ["mango", "mango-raw-ripe", "papaya", "papaya-raw"]);
add("banana", ["banana", "banana-green"]);
add("red-apple", ["apple", "pomegranate", "persimon-japani-fal", "ber-zizyphus-borehannu"]);
add("green-apple", ["guava", "amla-nelli-kai", "custard-apple-sharifa", "seetapal", "chikoos-sapota"]);
add("grapes", ["grapes", "jamun-narale-hannu"]);
add("pineapple", ["pineapple", "jack-fruit-ripe"]);
add("watermelon", ["water-melon"]);
add("lemon", ["lemon", "lime", "galgal-lemon"]);
add("tangerine", ["orange", "kinnow", "mousambi-sweet-lime"]);
add("pear", ["pear-marasebu"]);
add("peach", ["peach"]);
add("cherries", ["cherry", "plum", "litchi"]);
add("strawberry", ["strawberry", "dragon-fruit"]);
add("kiwi-fruit", ["kiwi-fruit", "fig-anjura-anjeer"]);
add("cooked-rice", ["rice", "rice-fine-superfine-grade-a"]);
add("bread", ["wheat-atta", "maida-atta", "suji-wheat"]);
add("beans", [
  "bengal-gram-dal-chana-dal", "bengal-gram-gram-whole", "black-gram-dal-urd-dal", "black-gram-urd-beans-whole",
  "cowpea-lobia-karamani", "field-bean-anumulu", "field-pea", "gram-raw-chholia", "green-gram-dal-moong-dal",
  "green-gram-moong-whole", "guar-seed-cluster-beans-seed", "kabuli-chana-chickpeas-white", "kulthi-horse-gram",
  "lentil-masur-whole", "masur-dal", "other-pulses", "peas-dry", "red-gram-split-arhar-dal-tur-dal", "red-gram-arhar-tur-whole",
  "arhar-dal-tur-dal", "arhar-tur-red-gram-whole", "soyabean",
]);
add("salt", ["black-pepper", "pepper-garbled", "cardamoms", "cloves", "nutmeg", "mace"]);
add("chestnut", ["cashewnuts", "arecanut-betelnut-supari", "tamarind-fruit"]);
add("sunflower", ["sunflower-sunflower-seed", "safflower", "marigold-calcutta"]);
add("olive", ["mustard-oil", "mentha-oil"]);
add("blossom", ["mustard", "indian-colza-sarson", "toria", "taramira"]);
add("white-flower", ["jasmine", "tube-flower", "tube-rose-loose", "cotton"]);
add("rose", ["rose-local"]);
add("fish", ["fish"]);
add("goat", ["goat"]);
add("ewe", ["sheep"]);
add("pig", ["pigs"]);
add("wood", ["wood", "firewood"]);
add("butter", ["ghee"]);
add("honey-pot", ["gur-jaggery", "khandsari-desi-khand"]);
add("hot-beverage", ["coffee"]);
add("chocolate-bar", ["cocoa"]);
add("leaf-fluttering-in-wind", ["tobacco", "lak-teora", "mahua", "dhaincha"]);

const BY_CATEGORY: Record<string, string> = {
  Cereals: "sheaf-of-rice",
  Pulses: "beans",
  Oilseeds: "seedling",
  Vegetables: "leafy-green",
  Fruits: "green-apple",
  Spices: "herb",
  Other: "seedling",
};

/** Every picture we ship, so a picture name (e.g. "sheaf-of-rice") can be passed where a slug is expected. */
const PICTURES = new Set([...Object.values(BY_SLUG), ...Object.values(BY_CATEGORY)]);

/** Public path of the commodity's picture. */
export function produceImage(slug: string, category?: string): string {
  const own = BY_SLUG[slug] ?? (PICTURES.has(slug) ? slug : undefined);
  return `/img/produce/${own ?? BY_CATEGORY[category ?? ""] ?? "seedling"}.png`;
}

/** Soft background per category, so lists read like a colourful market stall rather than a spreadsheet. */
export const CATEGORY_TINT: Record<string, string> = {
  Vegetables: "bg-lime-100 dark:bg-lime-300/15",
  Fruits: "bg-rose-100 dark:bg-rose-300/15",
  Cereals: "bg-amber-100 dark:bg-amber-300/15",
  Pulses: "bg-orange-100 dark:bg-orange-300/15",
  Oilseeds: "bg-yellow-100 dark:bg-yellow-300/15",
  Spices: "bg-red-100 dark:bg-red-300/15",
  Other: "bg-sky-100 dark:bg-sky-300/15",
};
export const tint = (category?: string) => CATEGORY_TINT[category ?? ""] ?? CATEGORY_TINT.Other;
