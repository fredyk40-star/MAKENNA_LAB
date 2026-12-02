export type StickerCategory =
  | "All"
  | "Animals"
  | "Nature"
  | "Ocean"
  | "Food"
  | "Space"
  | "Transport"
  | "Music & Art"
  | "Ghana & Culture"
  | "Weather"
  | "Magic & Fun";

export type CatalogSticker = {
  id: string;
  number: number;
  emoji: string;
  label: string;
  category: Exclude<StickerCategory, "All">;
  badgeBg: string;
};

export const STICKER_CATEGORIES: readonly StickerCategory[] = [
  "All",
  "Animals",
  "Nature",
  "Ocean",
  "Food",
  "Space",
  "Transport",
  "Music & Art",
  "Ghana & Culture",
  "Weather",
  "Magic & Fun",
] as const;

const BASE_STICKERS: ReadonlyArray<{
  emoji: string;
  noun: string;
  category: Exclude<StickerCategory, "All">;
}> = [
  // Animals (10)
  { emoji: "🦁", noun: "Lion", category: "Animals" },
  { emoji: "🐘", noun: "Elephant", category: "Animals" },
  { emoji: "🦓", noun: "Zebra", category: "Animals" },
  { emoji: "🦒", noun: "Giraffe", category: "Animals" },
  { emoji: "🐒", noun: "Monkey", category: "Animals" },
  { emoji: "🐢", noun: "Turtle", category: "Animals" },
  { emoji: "🦜", noun: "Parrot", category: "Animals" },
  { emoji: "🦋", noun: "Butterfly", category: "Animals" },
  { emoji: "🐐", noun: "Goat", category: "Animals" },
  { emoji: "🐝", noun: "Honeybee", category: "Animals" },
  // Nature (10)
  { emoji: "🌳", noun: "Baobab Tree", category: "Nature" },
  { emoji: "🌴", noun: "Palm Tree", category: "Nature" },
  { emoji: "🌺", noun: "Hibiscus", category: "Nature" },
  { emoji: "🌻", noun: "Sunflower", category: "Nature" },
  { emoji: "🌿", noun: "Leaf", category: "Nature" },
  { emoji: "🍄", noun: "Mushroom", category: "Nature" },
  { emoji: "🌵", noun: "Cactus", category: "Nature" },
  { emoji: "🌾", noun: "Grain", category: "Nature" },
  { emoji: "🪷", noun: "Lotus", category: "Nature" },
  { emoji: "🌱", noun: "Seedling", category: "Nature" },
  // Ocean (10)
  { emoji: "🐳", noun: "Whale", category: "Ocean" },
  { emoji: "🐬", noun: "Dolphin", category: "Ocean" },
  { emoji: "🐟", noun: "Fish", category: "Ocean" },
  { emoji: "🐠", noun: "Clownfish", category: "Ocean" },
  { emoji: "🐙", noun: "Octopus", category: "Ocean" },
  { emoji: "🦀", noun: "Crab", category: "Ocean" },
  { emoji: "🐚", noun: "Seashell", category: "Ocean" },
  { emoji: "🦈", noun: "Shark", category: "Ocean" },
  { emoji: "🦭", noun: "Seal", category: "Ocean" },
  { emoji: "🪼", noun: "Jellyfish", category: "Ocean" },
  // Food (10)
  { emoji: "🍎", noun: "Apple", category: "Food" },
  { emoji: "🥭", noun: "Mango", category: "Food" },
  { emoji: "🍌", noun: "Banana", category: "Food" },
  { emoji: "🍍", noun: "Pineapple", category: "Food" },
  { emoji: "🍉", noun: "Watermelon", category: "Food" },
  { emoji: "🥥", noun: "Coconut", category: "Food" },
  { emoji: "🌽", noun: "Maize", category: "Food" },
  { emoji: "🍊", noun: "Orange", category: "Food" },
  { emoji: "🍓", noun: "Strawberry", category: "Food" },
  { emoji: "🧁", noun: "Cupcake", category: "Food" },
  // Space (10)
  { emoji: "🚀", noun: "Rocket", category: "Space" },
  { emoji: "🪐", noun: "Planet", category: "Space" },
  { emoji: "⭐", noun: "Star", category: "Space" },
  { emoji: "🌙", noun: "Moon", category: "Space" },
  { emoji: "☄️", noun: "Comet", category: "Space" },
  { emoji: "🛸", noun: "Spacecraft", category: "Space" },
  { emoji: "🛰️", noun: "Satellite", category: "Space" },
  { emoji: "🌌", noun: "Galaxy", category: "Space" },
  { emoji: "🔭", noun: "Telescope", category: "Space" },
  { emoji: "🧑‍🚀", noun: "Astronaut", category: "Space" },
  // Transport (10)
  { emoji: "🚐", noun: "Trotro", category: "Transport" },
  { emoji: "🚌", noun: "Bus", category: "Transport" },
  { emoji: "🚂", noun: "Train", category: "Transport" },
  { emoji: "⛵", noun: "Sailboat", category: "Transport" },
  { emoji: "✈️", noun: "Airplane", category: "Transport" },
  { emoji: "🚲", noun: "Bicycle", category: "Transport" },
  { emoji: "🚒", noun: "Fire Engine", category: "Transport" },
  { emoji: "🚜", noun: "Tractor", category: "Transport" },
  { emoji: "🚁", noun: "Helicopter", category: "Transport" },
  { emoji: "🛶", noun: "Canoe", category: "Transport" },
  // Music & Art (10)
  { emoji: "🥁", noun: "Drum", category: "Music & Art" },
  { emoji: "🎸", noun: "Guitar", category: "Music & Art" },
  { emoji: "🎺", noun: "Trumpet", category: "Music & Art" },
  { emoji: "🎹", noun: "Piano", category: "Music & Art" },
  { emoji: "🎨", noun: "Palette", category: "Music & Art" },
  { emoji: "🖌️", noun: "Paintbrush", category: "Music & Art" },
  { emoji: "🖍️", noun: "Crayon", category: "Music & Art" },
  { emoji: "📚", noun: "Storybooks", category: "Music & Art" },
  { emoji: "🎭", noun: "Theatre", category: "Music & Art" },
  { emoji: "🎵", noun: "Music Note", category: "Music & Art" },
  // Ghana & Culture (10)
  { emoji: "🇬🇭", noun: "Ghana Flag", category: "Ghana & Culture" },
  { emoji: "👑", noun: "Royal Crown", category: "Ghana & Culture" },
  { emoji: "🧶", noun: "Kente Thread", category: "Ghana & Culture" },
  { emoji: "🏺", noun: "Clay Pot", category: "Ghana & Culture" },
  { emoji: "🪘", noun: "Talking Drum", category: "Ghana & Culture" },
  { emoji: "🧺", noun: "Woven Basket", category: "Ghana & Culture" },
  { emoji: "🕊️", noun: "Peace Dove", category: "Ghana & Culture" },
  { emoji: "🌾", noun: "Harvest", category: "Ghana & Culture" },
  { emoji: "🏡", noun: "Homestead", category: "Ghana & Culture" },
  { emoji: "🤝", noun: "Unity", category: "Ghana & Culture" },
  // Weather (10)
  { emoji: "☀️", noun: "Sunshine", category: "Weather" },
  { emoji: "🌈", noun: "Rainbow", category: "Weather" },
  { emoji: "☁️", noun: "Cloud", category: "Weather" },
  { emoji: "🌧️", noun: "Raincloud", category: "Weather" },
  { emoji: "⛈️", noun: "Thunderstorm", category: "Weather" },
  { emoji: "🌬️", noun: "Breeze", category: "Weather" },
  { emoji: "❄️", noun: "Snowflake", category: "Weather" },
  { emoji: "⚡", noun: "Lightning", category: "Weather" },
  { emoji: "🌊", noun: "Ocean Wave", category: "Weather" },
  { emoji: "🌋", noun: "Volcano", category: "Weather" },
  // Magic & Fun (10)
  { emoji: "🪁", noun: "Kite", category: "Magic & Fun" },
  { emoji: "🎈", noun: "Balloon", category: "Magic & Fun" },
  { emoji: "🎁", noun: "Gift", category: "Magic & Fun" },
  { emoji: "🏆", noun: "Trophy", category: "Magic & Fun" },
  { emoji: "🥇", noun: "Gold Medal", category: "Magic & Fun" },
  { emoji: "💎", noun: "Gemstone", category: "Magic & Fun" },
  { emoji: "🪄", noun: "Magic Wand", category: "Magic & Fun" },
  { emoji: "🧩", noun: "Puzzle Piece", category: "Magic & Fun" },
  { emoji: "⚽", noun: "Football", category: "Magic & Fun" },
  { emoji: "🧸", noun: "Teddy Bear", category: "Magic & Fun" },
];

const ADJECTIVES: readonly string[] = [
  "Sunny", "Golden", "Happy", "Sparkling", "Bouncy", "Brave", "Clever", "Gentle", "Rainbow", "Cosmic",
  "Royal", "Tiny", "Giant", "Dancing", "Playful", "Lucky", "Friendly", "Speedy", "Cozy", "Bright",
  "Cheerful", "Mighty", "Curious", "Shining", "Kind", "Jolly", "Swift", "Glowing", "Wonder", "Starry",
  "Emerald", "Amber", "Ruby", "Sapphire", "Coral", "Breezy", "Merry", "Noble", "Smiling", "Daring",
  "Dreamy", "Vibrant", "Radiant", "Sweet", "Velvet", "Crystal", "Silver", "Bronze", "Festive", "Magical",
  "Wild", "Peaceful", "Zesty", "Perky", "Breezing", "Floating", "Jumping", "Singing", "Twinkling", "Gliding",
  "Savannah", "Forest", "Harbour", "Valley", "Mountain", "Island", "Meadow", "River", "Garden", "Sunrise",
  "Sunset", "Moonlit", "Twilight", "Morning", "Spring", "Summer", "Harvest", "Tropic", "Coastal", "Horizon",
  "Classic", "Super", "Mega", "Ultra", "Mini", "Grand", "Champion", "Hero", "Explorer", "Scholar",
  "Story", "Melody", "Rhythm", "Harmony", "Treasure", "Spark", "Beacon", "Pebble", "Feather", "Whistle",
];

const BADGE_TINTS: readonly string[] = [
  "bg-amber-500/15",
  "bg-emerald-500/15",
  "bg-sky-500/15",
  "bg-emerald-200/15",
  "bg-rose-500/15",
  "bg-teal-500/15",
];

export const TOTAL_STICKERS = BASE_STICKERS.length * ADJECTIVES.length; // 100 * 100 = 10,000

/** Deterministically builds sticker `index` (0 .. 9999). */
export function getStickerByIndex(index: number): CatalogSticker {
  const safeIndex = ((index % TOTAL_STICKERS) + TOTAL_STICKERS) % TOTAL_STICKERS;
  const baseIdx = safeIndex % BASE_STICKERS.length;
  const adjIdx = Math.floor(safeIndex / BASE_STICKERS.length);
  const base = BASE_STICKERS[baseIdx]!;
  const adj = ADJECTIVES[adjIdx]!;
  return {
    id: `sticker-${String(safeIndex + 1).padStart(5, "0")}`,
    number: safeIndex + 1,
    emoji: base.emoji,
    label: `${adj} ${base.noun}`,
    category: base.category,
    badgeBg: BADGE_TINTS[safeIndex % BADGE_TINTS.length]!,
  };
}

let cachedAllStickers: CatalogSticker[] | null = null;

export function getAllStickers(): readonly CatalogSticker[] {
  if (!cachedAllStickers) {
    cachedAllStickers = Array.from({ length: TOTAL_STICKERS }, (_, i) => getStickerByIndex(i));
  }
  return cachedAllStickers;
}

export function queryStickers(options: {
  category?: StickerCategory;
  search?: string;
  page?: number;
  pageSize?: number;
}): {
  items: CatalogSticker[];
  total: number;
  totalPages: number;
  page: number;
} {
  const { category = "All", search = "", page = 1, pageSize = 24 } = options;
  const term = search.trim().toLowerCase();
  const all = getAllStickers();

  const filtered = all.filter((s) => {
    if (category !== "All" && s.category !== category) return false;
    if (term && !s.label.toLowerCase().includes(term) && !String(s.number).includes(term)) {
      return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
    totalPages,
    page: safePage,
  };
}
