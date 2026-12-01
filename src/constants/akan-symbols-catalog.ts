export type AkanVirtueCategory =
  | "All"
  | "Wisdom & Learning"
  | "Unity & Peace"
  | "Strength & Courage"
  | "Love & Kindness"
  | "Leadership & Responsibility"
  | "Heritage & Gratitude";

export type AkanCulturalSymbol = {
  id: string;
  number: number;
  name: string;
  title: string;
  category: Exclude<AkanVirtueCategory, "All">;
  reminder: string;
  meaning: string;
  question: string;
};

export const AKAN_SYMBOL_CATEGORIES: readonly AkanVirtueCategory[] = [
  "All",
  "Wisdom & Learning",
  "Unity & Peace",
  "Strength & Courage",
  "Love & Kindness",
  "Leadership & Responsibility",
  "Heritage & Gratitude",
] as const;

type SymbolSeed = {
  name: string;
  title: string;
  category: Exclude<AkanVirtueCategory, "All">;
  reminder: string;
  meaning: string;
  question: string;
};

// 50 core Akan Adinkra & cultural symbol traditions
const SYMBOL_SEEDS: readonly SymbolSeed[] = [
  { name: "Sankofa", title: "Learn from the past", category: "Wisdom & Learning", reminder: "🐦", meaning: "Go back and fetch wisdom from what came before so you can build a wiser future.", question: "What helpful lesson did you learn from yesterday?" },
  { name: "Dwennimmen", title: "Strength with humility", category: "Strength & Courage", reminder: "🐏", meaning: "The ram's horns remind us that true strength stays gentle, respectful, and ready to learn.", question: "How can you be strong and kind today?" },
  { name: "Gye Nyame", title: "Hope and reverence", category: "Heritage & Gratitude", reminder: "✨", meaning: "Expresses deep trust in the Creator and gratitude for life.", question: "What are you thankful for today?" },
  { name: "Nyansapo", title: "Wisdom knot", category: "Wisdom & Learning", reminder: "🪢", meaning: "A wise knot can be untied only by patience, thoughtfulness, and understanding.", question: "When did taking your time help you solve a puzzle?" },
  { name: "Akoma", title: "Patience and love", category: "Love & Kindness", reminder: "❤️", meaning: "Represents a warm heart, patience, faithfulness, and caring for others.", question: "How can you show patience to a friend or sibling?" },
  { name: "Nkyinkyim", title: "Life's twists and resilience", category: "Strength & Courage", reminder: "〰️", meaning: "Life's path bends and turns, teaching adaptability and steady courage.", question: "What helps you keep trying when something feels tricky?" },
  { name: "Mate Masie", title: "What I hear, I keep", category: "Wisdom & Learning", reminder: "👂", meaning: "Honours careful listening, remembering good advice, and keeping trust.", question: "Who gave you good advice that you still remember?" },
  { name: "Ese Ne Tekrema", title: "Teeth and tongue", category: "Unity & Peace", reminder: "🤝", meaning: "Teeth and tongue live side by side and cooperate even when misunderstandings happen.", question: "How can friends make up kindly after a disagreement?" },
  { name: "Fihankra", title: "Safe home and family", category: "Heritage & Gratitude", reminder: "🏡", meaning: "Symbolizes the traditional courtyard home—safety, warmth, and belonging.", question: "What makes your home or classroom feel safe and welcoming?" },
  { name: "Boa Me Na Me Mmoa Wo", title: "Help me and let me help you", category: "Unity & Peace", reminder: "🤲", meaning: "Celebrates teamwork, shared chores, and helping neighbours.", question: "Who can you help today?" },
  { name: "Fawohodie", title: "Freedom with responsibility", category: "Leadership & Responsibility", reminder: "🕊️", meaning: "Reminds us that independence comes with caring for our choices and community.", question: "What responsibility do you handle well on your own?" },
  { name: "Bi Nka Bi", title: "No one should bite another", category: "Unity & Peace", reminder: "⚖️", meaning: "Stands for fairness, harmony, and avoiding hurtful words or actions.", question: "How can we keep games fair for everyone?" },
  { name: "Aya", title: "The hardy fern", category: "Strength & Courage", reminder: "🌿", meaning: "A fern grows even in tough soil, symbolizing endurance and resourcefulness.", question: "Tell about a time you did not give up!" },
  { name: "Wawa Aba", title: "Seed of the wawa tree", category: "Strength & Courage", reminder: "🌰", meaning: "The hard wawa seed inspires toughness, grit, and steady effort.", question: "What new skill are you practising bit by bit?" },
  { name: "Kuntunkantan", title: "Do not be puffed up", category: "Wisdom & Learning", reminder: "🌾", meaning: "Warns against pride and encourages modesty and respect for all people.", question: "Why is it good to celebrate others' successes too?" },
  { name: "Dame-Dame", title: "Strategy and intelligence", category: "Wisdom & Learning", reminder: "♟️", meaning: "Named after a classic board game, symbolizing clever thinking and planning ahead.", question: "What is your favourite thinking game?" },
  { name: "Mpatapo", title: "Knot of reconciliation", category: "Unity & Peace", reminder: "🎀", meaning: "Represents peacemaking and tying harmony back together after conflict.", question: "What kind words help bring peace?" },
  { name: "Nkonsonkonson", title: "Linked chain of unity", category: "Unity & Peace", reminder: "⛓️", meaning: "Like links in a chain, a family and community grow stronger together.", question: "What can a team do better than one person alone?" },
  { name: "Akoben", title: "War horn of readiness", category: "Leadership & Responsibility", reminder: "📯", meaning: "Calls people to stay alert, vigilant, and ready to serve when needed.", question: "How do you get ready for school or learning time?" },
  { name: "Bese Saka", title: "Bunch of kola nuts", category: "Heritage & Gratitude", reminder: "🧺", meaning: "Represents abundance, hospitality, and sharing blessings with guests.", question: "How does your family welcome visitors?" },
  { name: "Denkyem", title: "Crocodile adaptability", category: "Strength & Courage", reminder: "🐊", meaning: "A crocodile lives in water yet breathes air—teaching smart adaptability.", question: "How do you adjust when plans change?" },
  { name: "Ananse Ntontan", title: "Spider's web", category: "Wisdom & Learning", reminder: "🕸️", meaning: "Honours creativity, storytelling, and intricate craftsmanship like Ananse stories.", question: "What story would you like to tell or draw?" },
  { name: "Odo Nnyew Fie Kwan", title: "Love never loses its way home", category: "Love & Kindness", reminder: "🏠", meaning: "Teaches that genuine care and family love always guide us back.", question: "Who shows you care every day?" },
  { name: "Ntesie", title: "Knowledge and memory", category: "Wisdom & Learning", reminder: "📖", meaning: "Another name for Mate Masie, celebrating the joy of learning and remembering.", question: "What fact are you proud of remembering?" },
  { name: "Adwo", title: "Calmness and peace", category: "Unity & Peace", reminder: "🌅", meaning: "Stands for serenity, cool temper, and peaceful dialogue.", question: "What helps you feel calm when things are noisy?" },
  { name: "Abusua Pa", title: "Good family bond", category: "Heritage & Gratitude", reminder: "👨‍👩‍👧‍👦", meaning: "Celebrates family support, shared meals, and looking after one another.", question: "What do you enjoy doing with your family?" },
  { name: "Funtunfunefu", title: "Shared stomach, common goal", category: "Unity & Peace", reminder: "🫂", meaning: "Two crocodiles sharing one stomach teach that sharing helps everyone thrive.", question: "Why does sharing snacks or toys help everyone smile?" },
  { name: "Okodee Mmowere", title: "Eagle's talons", category: "Strength & Courage", reminder: "🦅", meaning: "Symbolizes focus, bravery, and clear vision from above.", question: "What goal are you focusing on this week?" },
  { name: "Hye Wonhye", title: "That which cannot be burned", category: "Strength & Courage", reminder: "🔥", meaning: "Honours endurance and standing firm in what is honest and right.", question: "Why is telling the truth important?" },
  { name: "Akofena", title: "Sword of honour", category: "Leadership & Responsibility", reminder: "🛡️", meaning: "Represents state leadership, duty, and protecting peace.", question: "What makes a fair and helpful class leader?" },
  { name: "Nyame Dua", title: "Tree of God's protection", category: "Heritage & Gratitude", reminder: "🌳", meaning: "A traditional courtyard symbol reminding families of care and gratitude.", question: "Why do trees matter in a home compound?" },
  { name: "Sesa Woruban", title: "Transform your character", category: "Wisdom & Learning", reminder: "🦋", meaning: "Combines the morning star and wheel—encouraging fresh starts and growth.", question: "What good habit do you want to grow?" },
  { name: "Nsoromma", title: "Child of the heavens", category: "Heritage & Gratitude", reminder: "⭐", meaning: "A star reminding every child that they are watched over and valued.", question: "What makes you shine in your own special way?" },
  { name: "Osram Ne Nsoromma", title: "Moon and star harmony", category: "Love & Kindness", reminder: "🌙", meaning: "Symbolizes faithfulness, warmth, and peaceful companionship.", question: "What is your favourite thing to notice in the night sky?" },
  { name: "Kete", title: "Woven Kente cloth", category: "Heritage & Gratitude", reminder: "🧶", meaning: "Every coloured thread woven together creates beauty, honour, and heritage.", question: "Which bright colour do you love in Kente designs?" },
  { name: "Eban", title: "Fence of safety", category: "Love & Kindness", reminder: "🧱", meaning: "Symbolizes home security, care, and looking out for younger ones.", question: "How do we help keep younger children safe?" },
  { name: "Tamfo Bebre", title: "Focus on your own good path", category: "Strength & Courage", reminder: "🛤️", meaning: "Encourages steady diligence without jealousy.", question: "How do you cheer for classmates?" },
  { name: "Pempamsie", title: "Sew in readiness", category: "Leadership & Responsibility", reminder: "🪡", meaning: "Preparation and careful planning keep everything strong like sturdy stitches.", question: "How do you prepare your school bag before morning?" },
  { name: "Kwatakye Atiko", title: "Valour and service", category: "Leadership & Responsibility", reminder: "🏅", meaning: "Celebrates bravery and stepping up to help others.", question: "When did you help someone who needed a hand?" },
  { name: "Mmra Krado", title: "Seal of law and order", category: "Leadership & Responsibility", reminder: "🔐", meaning: "Reminds communities that clear, fair rules protect everyone.", question: "What classroom rule helps everyone learn happily?" },
  { name: "Mframadan", title: "Wind-resistant house", category: "Strength & Courage", reminder: "🌬️", meaning: "Represents strong foundations able to stand steady in storms.", question: "What makes a friendship strong?" },
  { name: "Mmusuyidee", title: "Good fortune and hope", category: "Heritage & Gratitude", reminder: "🌈", meaning: "A symbol of renewal, optimism, and welcoming brighter days.", question: "What are you excited to learn next?" },
  { name: "Asase Ye Duru", title: "Earth has weight and value", category: "Heritage & Gratitude", reminder: "🌍", meaning: "Teaches deep respect for the land, soil, farms, and nature.", question: "How can we care for the land around our school?" },
  { name: "Nkyimu", title: "Measured craftsmanship", category: "Wisdom & Learning", reminder: "📐", meaning: "Represents precision, patience, and neatness in handiwork and study.", question: "How does taking care make your writing or drawing neater?" },
  { name: "Nea Ope Se Obedi Hene", title: "Service before leadership", category: "Leadership & Responsibility", reminder: "👑", meaning: "He who wishes to lead must first learn to serve kindly.", question: "How can a leader serve their friends?" },
  { name: "Akoko Nan", title: "The hen's foot", category: "Love & Kindness", reminder: "🐔", meaning: "A mother hen steps on her chicks to guide, never to harm—loving correction.", question: "How do adults guide us safely while caring for us?" },
  { name: "Onyankopon Adom Nti", title: "By grace, all is well", category: "Heritage & Gratitude", reminder: "☀️", meaning: "Expresses thankfulness for harvest, family, and daily food.", question: "What is your favourite meal to share with family?" },
  { name: "Owuo Atwedee", title: "Shared human journey", category: "Love & Kindness", reminder: "🪜", meaning: "Reminds everyone to treat every person with dignity and kindness.", question: "How do we treat everyone respectfully?" },
  { name: "Nduah", title: "Roots and heritage", category: "Heritage & Gratitude", reminder: "🌱", meaning: "Strong roots keep a tall tree standing and remind us where we come from.", question: "What story from your elders do you enjoy hearing?" },
  { name: "Mmere Dane", title: "Time changes", category: "Wisdom & Learning", reminder: "⏳", meaning: "Nothing stays hard forever; patience and effort bring new seasons.", question: "What feels easier now than when you first started?" },
];

// 200 cultural exploration lenses => 50 * 200 = 10,000 entries
const CULTURAL_CONTEXTS: readonly string[] = Array.from({ length: 200 }, (_, idx) => {
  const settings = [
    "Classroom Circle", "Family Storytime", "Kente Workshop", "Village Courtyard", "Morning Assembly",
    "Art & Stamp Corner", "Proverb Club", "Reading Buddy", "Harmony Walk", "Harvest Festival",
    "Music & Drum Hour", "Kindness Journal", "Craft Table", "Community Helper", "Evening Tales",
    "Friendship Bench", "Garden Reflection", "History Path", "Listening Post", "Explorer Card",
  ];
  const setting = settings[idx % settings.length]!;
  const edition = Math.floor(idx / settings.length) + 1;
  return `${setting} · Set ${edition}`;
});

export const TOTAL_AKAN_SYMBOLS = SYMBOL_SEEDS.length * CULTURAL_CONTEXTS.length; // 50 * 200 = 10,000

export function getAkanSymbolByIndex(index: number): AkanCulturalSymbol {
  const safeIndex = ((index % TOTAL_AKAN_SYMBOLS) + TOTAL_AKAN_SYMBOLS) % TOTAL_AKAN_SYMBOLS;
  const seed = SYMBOL_SEEDS[safeIndex % SYMBOL_SEEDS.length]!;
  const context = CULTURAL_CONTEXTS[Math.floor(safeIndex / SYMBOL_SEEDS.length)]!;

  return {
    id: `akan-${String(safeIndex + 1).padStart(5, "0")}`,
    number: safeIndex + 1,
    name: `${seed.name} (${context})`,
    title: seed.title,
    category: seed.category,
    reminder: seed.reminder,
    meaning: seed.meaning,
    question: seed.question,
  };
}

let cachedAkanSymbols: AkanCulturalSymbol[] | null = null;

export function getAllAkanSymbols(): readonly AkanCulturalSymbol[] {
  if (!cachedAkanSymbols) {
    cachedAkanSymbols = Array.from({ length: TOTAL_AKAN_SYMBOLS }, (_, i) =>
      getAkanSymbolByIndex(i),
    );
  }
  return cachedAkanSymbols;
}

export function queryAkanSymbols(options: {
  category?: AkanVirtueCategory;
  search?: string;
  page?: number;
  pageSize?: number;
}): {
  items: AkanCulturalSymbol[];
  total: number;
  totalPages: number;
  page: number;
} {
  const { category = "All", search = "", page = 1, pageSize = 8 } = options;
  const term = search.trim().toLowerCase();
  const all = getAllAkanSymbols();

  const filtered = all.filter((item) => {
    if (category !== "All" && item.category !== category) return false;
    if (
      term &&
      !item.name.toLowerCase().includes(term) &&
      !item.title.toLowerCase().includes(term) &&
      !item.meaning.toLowerCase().includes(term) &&
      !String(item.number).includes(term)
    ) {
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
