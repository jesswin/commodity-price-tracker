import { slugify } from "./normalize";

export const CATEGORIES = [
  "Cereals",
  "Pulses",
  "Oilseeds",
  "Vegetables",
  "Fruits",
  "Spices",
  "Other",
] as const;
export type Category = (typeof CATEGORIES)[number];

// Commodity names as AGMARKNET publishes them. Unlisted commodities default to "Other".
const MAP: Record<Exclude<Category, "Other">, string[]> = {
  Cereals: [
    "Bajra(Pearl Millet/Cumbu)", "Barley(Jau)", "Foxtail Millet(Navane)", "Jowar(Sorghum)",
    "Kodo Millet(Varagu)", "Maize", "Millets", "Paddy(Basmati)", "Paddy(Common)",
    "Paddy(Fine/Superfine/Grade A)", "Ragi(Finger Millet)", "Rajgir", "Rice",
    "Rice(Fine/Superfine/Grade A)", "Wheat", "Little Millet", "Kangni", "Paddy(Dhan)(Basmati)",
    "Paddy(Dhan)(Common)", "Wheat Atta", "Maida Atta", "Suji(Wheat)",
  ],
  Pulses: [
    "Bengal Gram Dal(Chana Dal)", "Bengal Gram(Gram)(Whole)", "Black Gram Dal(Urd Dal)",
    "Black Gram(Urd Beans)(Whole)", "Cowpea(Lobia/Karamani)", "Field Pea", "Gram Raw(Chholia)",
    "Green Gram Dal(Moong Dal)", "Green Gram(Moong)(Whole)", "Kabuli Chana(Chickpeas-White)",
    "Kulthi(Horse Gram)", "Lentil(Masur)(Whole)", "Masur Dal", "Peas(Dry)",
    "Red gram split/Arhar dal/Tur dal", "Red gram/Arhar/Tur(whole)", "Field Bean(Anumulu)",
    "Moath Dal", "Guar Seed(Cluster Beans Seed)", "Alsandikai", "Arhar Dal(Tur Dal)",
    "Arhar (Tur/Red Gram)(Whole)", "Other Pulses",
  ],
  Oilseeds: [
    "Castor Seed", "Copra", "Coconut Seed", "Ground Nut Seed", "Groundnut", "Groundnut pods(raw)",
    "Groundnut(Split)", "Indian Colza(Sarson)", "Linseed", "Mustard", "Niger Seed(Ramtil)",
    "Sesamum(Sesame,Gingelly,Til)", "Soyabean", "Sunflower/Sunflower Seed", "Safflower",
    "Taramira", "Toria", "Cotton Seed", "Mahua Seed(Hippe seed)",
  ],
  Vegetables: [
    "Amaranthus", "Amranthas Red", "Ashgourd", "Baby Corn", "Beans", "Beetroot",
    "Bhindi(Ladies Finger)", "Bitter gourd", "Bottle gourd", "Brinjal", "Cabbage", "Capsicum",
    "Carrot", "Cauliflower", "Chhappan Kaddu", "Chilly Capsicum", "Chow Chow", "Cluster beans",
    "Colacasia", "Coriander(Leaves)", "Cowpea(Veg)", "Cucumbar(Kheera)", "Drumstick",
    "Duster Beans", "Elephant Yam(Suran)/Amorphophallus", "French Beans(Frasbean)",
    "Green Avare(W)", "Green Chilli", "Green Peas", "Guar", "Indian Beans(Seam)", "Kakada",
    "Knool Khol", "Ladies Finger", "Leafy Vegetable", "Little gourd(Kundru)", "Methi(Leaves)",
    "Mint(Pudina)", "Mushroom", "Onion", "Onion Green", "Other green and fresh vegetables",
    "Pea Pod/Pea Cod/हरी मटर", "Peas Wet", "Pegeon Pea(Arhar Fali)", "Pointed gourd(Parval)",
    "Potato", "Pumpkin", "Raddish", "Ridgeguard(Tori)", "Seemebadnekai", "Sem", "Snakeguard",
    "Spinach", "Sponge gourd", "Squash(Chappal Kadoo)", "Surat Beans(Papadi)", "Sweet Corn",
    "Sweet Potato", "Sweet Pumpkin", "Tapioca", "Thogrikai", "Thondekai", "Tinda", "Tomato",
    "Turnip", "Wild Cucumber", "Yam", "Yam(Ratalu)", "Banana - Green", "Papaya(Raw)",
    "Ginger(Green)", "Turmeric(raw)", "Lemon", "Galgal(Lemon)", "Bunch Beans", "Round gourd",
    "Mango(Raw-Ripe)", "Chapparad Avare", "Long Melon(Kakri)", "White Pumpkin", "Coleus",
  ],
  Fruits: [
    "Amla(Nelli Kai)", "Apple", "Banana", "Chikoos(Sapota)", "Custard Apple(Sharifa)",
    "Fig(Anjura/Anjeer)", "Grapes", "Guava", "Jack Fruit(Ripe)", "Karbuja(Musk Melon)", "Kinnow",
    "Lime", "Mango", "Mousambi(Sweet Lime)", "Orange", "Papaya", "Pear(Marasebu)",
    "Persimon(Japani Fal)", "Pineapple", "Pomegranate", "Seetapal", "Tender Coconut",
    "Water Melon", "Coconut", "Litchi", "Plum", "Peach", "Cherry", "Kiwi Fruit", "Dragon fruit",
    "Strawberry", "Ber(Zizyphus/Borehannu)", "Jamun(Narale Hannu)", "Tamarind Fruit",
  ],
  Spices: [
    "Black pepper", "Chili Red", "Corriander seed", "Cummin Seed(Jeera)", "Dry Chillies",
    "Garlic", "Ginger(Dry)", "Methi Seeds", "Turmeric", "Cardamoms", "Cloves", "Ajwan",
    "Soanf", "Nutmeg", "Mace", "Kalonji", "Pepper Garbled", "Suva(Dill Seed)",
  ],
};

const LOOKUP = new Map<string, Category>();
for (const [cat, names] of Object.entries(MAP) as [Category, string[]][]) {
  for (const n of names) LOOKUP.set(slugify(n), cat);
}

export function categoryFor(commodityName: string): Category {
  return LOOKUP.get(slugify(commodityName)) ?? "Other";
}
