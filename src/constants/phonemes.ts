export type PhonemeCategory =
  | "short_vowel"
  | "long_vowel"
  | "consonant"
  | "digraph"
  | "r_controlled"
  | "diphthong"
  | "blend";

export type MouthShape = "closed" | "wide" | "open" | "rounded" | "teeth" | "tongue";

export type Phoneme = {
  id: string;
  grapheme: string;
  ipa: string;
  category: PhonemeCategory;
  examples: readonly string[];
  mouthShape: MouthShape;
  color: string;
};

export type InitialBlend = {
  blend: string;
  examples: readonly string[];
};

export const ALL_PHONEMES = [
  { id: "short-i", grapheme: "i", ipa: "/ɪ/", category: "short_vowel", examples: ["sit", "fish"], mouthShape: "wide", color: "#FDE68A" },
  { id: "short-e", grapheme: "e", ipa: "/e/", category: "short_vowel", examples: ["bed", "pen"], mouthShape: "wide", color: "#FDE68A" },
  { id: "short-a", grapheme: "a", ipa: "/æ/", category: "short_vowel", examples: ["cat", "map"], mouthShape: "open", color: "#FDE68A" },
  { id: "short-o", grapheme: "o", ipa: "/ɒ/", category: "short_vowel", examples: ["hot", "pot"], mouthShape: "rounded", color: "#FDE68A" },
  { id: "short-u", grapheme: "u", ipa: "/ʌ/", category: "short_vowel", examples: ["cup", "sun"], mouthShape: "open", color: "#FDE68A" },
  { id: "short-oo", grapheme: "oo", ipa: "/ʊ/", category: "short_vowel", examples: ["book", "foot"], mouthShape: "rounded", color: "#FDE68A" },
  { id: "schwa", grapheme: "a", ipa: "/ə/", category: "short_vowel", examples: ["about", "sofa"], mouthShape: "open", color: "#FDE68A" },
  { id: "long-ee", grapheme: "ee", ipa: "/iː/", category: "long_vowel", examples: ["see", "green"], mouthShape: "wide", color: "#FDBA74" },
  { id: "long-oo", grapheme: "oo", ipa: "/uː/", category: "long_vowel", examples: ["moon", "food"], mouthShape: "rounded", color: "#FDBA74" },
  { id: "r-ar", grapheme: "ar", ipa: "/ɑː/", category: "r_controlled", examples: ["car", "star"], mouthShape: "open", color: "#C4B5FD" },
  { id: "r-or", grapheme: "or", ipa: "/ɔː/", category: "r_controlled", examples: ["corn", "short"], mouthShape: "rounded", color: "#C4B5FD" },
  { id: "r-er", grapheme: "er", ipa: "/ɜː/", category: "r_controlled", examples: ["her", "bird"], mouthShape: "wide", color: "#C4B5FD" },
  { id: "diphthong-ai", grapheme: "a_e", ipa: "/eɪ/", category: "diphthong", examples: ["day", "rain"], mouthShape: "wide", color: "#A7F3D0" },
  { id: "diphthong-i", grapheme: "i_e", ipa: "/aɪ/", category: "diphthong", examples: ["my", "kite"], mouthShape: "open", color: "#A7F3D0" },
  { id: "diphthong-oi", grapheme: "oi", ipa: "/ɔɪ/", category: "diphthong", examples: ["boy", "coin"], mouthShape: "rounded", color: "#A7F3D0" },
  { id: "diphthong-ou", grapheme: "o_e", ipa: "/əʊ/", category: "diphthong", examples: ["go", "home"], mouthShape: "rounded", color: "#A7F3D0" },
  { id: "diphthong-ow", grapheme: "ow", ipa: "/aʊ/", category: "diphthong", examples: ["now", "cow"], mouthShape: "open", color: "#A7F3D0" },
  { id: "diphthong-ear", grapheme: "ear", ipa: "/ɪə/", category: "diphthong", examples: ["near", "dear"], mouthShape: "wide", color: "#A7F3D0" },
  { id: "diphthong-air", grapheme: "air", ipa: "/eə/", category: "diphthong", examples: ["hair", "chair"], mouthShape: "teeth", color: "#A7F3D0" },
  { id: "diphthong-ure", grapheme: "ure", ipa: "/ʊə/", category: "diphthong", examples: ["tour", "pure"], mouthShape: "rounded", color: "#A7F3D0" },
  { id: "consonant-p", grapheme: "p", ipa: "/p/", category: "consonant", examples: ["pen", "pig"], mouthShape: "closed", color: "#BFDBFE" },
  { id: "consonant-b", grapheme: "b", ipa: "/b/", category: "consonant", examples: ["ball", "bat"], mouthShape: "closed", color: "#BFDBFE" },
  { id: "consonant-t", grapheme: "t", ipa: "/t/", category: "consonant", examples: ["top", "ten"], mouthShape: "teeth", color: "#BFDBFE" },
  { id: "consonant-d", grapheme: "d", ipa: "/d/", category: "consonant", examples: ["dog", "den"], mouthShape: "teeth", color: "#BFDBFE" },
  { id: "consonant-k", grapheme: "k", ipa: "/k/", category: "consonant", examples: ["cat", "kite"], mouthShape: "open", color: "#BFDBFE" },
  { id: "consonant-g", grapheme: "g", ipa: "/ɡ/", category: "consonant", examples: ["go", "gum"], mouthShape: "open", color: "#BFDBFE" },
  { id: "consonant-f", grapheme: "f", ipa: "/f/", category: "consonant", examples: ["fish", "fan"], mouthShape: "teeth", color: "#BFDBFE" },
  { id: "consonant-v", grapheme: "v", ipa: "/v/", category: "consonant", examples: ["van", "vet"], mouthShape: "teeth", color: "#BFDBFE" },
  { id: "digraph-thin", grapheme: "th", ipa: "/θ/", category: "digraph", examples: ["thin", "thumb"], mouthShape: "tongue", color: "#BFDBFE" },
  { id: "digraph-this", grapheme: "th", ipa: "/ð/", category: "digraph", examples: ["this", "that"], mouthShape: "tongue", color: "#BFDBFE" },
  { id: "consonant-s", grapheme: "s", ipa: "/s/", category: "consonant", examples: ["sun", "sock"], mouthShape: "teeth", color: "#BFDBFE" },
  { id: "consonant-z", grapheme: "z", ipa: "/z/", category: "consonant", examples: ["zoo", "zip"], mouthShape: "teeth", color: "#BFDBFE" },
  { id: "digraph-sh", grapheme: "sh", ipa: "/ʃ/", category: "digraph", examples: ["ship", "shop"], mouthShape: "rounded", color: "#BFDBFE" },
  { id: "digraph-zh", grapheme: "s", ipa: "/ʒ/", category: "digraph", examples: ["measure", "usual"], mouthShape: "rounded", color: "#BFDBFE" },
  { id: "consonant-h", grapheme: "h", ipa: "/h/", category: "consonant", examples: ["hat", "hen"], mouthShape: "open", color: "#BFDBFE" },
  { id: "digraph-ch", grapheme: "ch", ipa: "/tʃ/", category: "digraph", examples: ["chair", "chin"], mouthShape: "teeth", color: "#BFDBFE" },
  { id: "consonant-j", grapheme: "j", ipa: "/dʒ/", category: "consonant", examples: ["jam", "jet"], mouthShape: "teeth", color: "#BFDBFE" },
  { id: "consonant-m", grapheme: "m", ipa: "/m/", category: "consonant", examples: ["moon", "map"], mouthShape: "closed", color: "#BFDBFE" },
  { id: "consonant-n", grapheme: "n", ipa: "/n/", category: "consonant", examples: ["net", "nose"], mouthShape: "teeth", color: "#BFDBFE" },
  { id: "digraph-ng", grapheme: "ng", ipa: "/ŋ/", category: "digraph", examples: ["ring", "song"], mouthShape: "open", color: "#BFDBFE" },
  { id: "consonant-l", grapheme: "l", ipa: "/l/", category: "consonant", examples: ["leg", "lip"], mouthShape: "teeth", color: "#BFDBFE" },
  { id: "consonant-r", grapheme: "r", ipa: "/r/", category: "consonant", examples: ["red", "run"], mouthShape: "rounded", color: "#BFDBFE" },
  { id: "consonant-y", grapheme: "y", ipa: "/j/", category: "consonant", examples: ["yes", "yam"], mouthShape: "wide", color: "#BFDBFE" },
  { id: "consonant-w", grapheme: "w", ipa: "/w/", category: "consonant", examples: ["wet", "win"], mouthShape: "rounded", color: "#BFDBFE" },
] as const satisfies readonly Phoneme[];

export const INITIAL_BLENDS: readonly InitialBlend[] = [
  { blend: "bl", examples: ["blue", "black"] },
  { blend: "br", examples: ["brown", "bread"] },
  { blend: "cl", examples: ["clap", "clock"] },
  { blend: "cr", examples: ["crab", "crop"] },
  { blend: "dr", examples: ["drum", "drop"] },
  { blend: "fl", examples: ["flag", "flower"] },
  { blend: "fr", examples: ["frog", "fruit"] },
  { blend: "gl", examples: ["glass", "glove"] },
  { blend: "gr", examples: ["green", "grass"] },
  { blend: "pl", examples: ["play", "plant"] },
  { blend: "pr", examples: ["prize", "press"] },
  { blend: "sc", examples: ["scarf", "scout"] },
  { blend: "sk", examples: ["sky", "skate"] },
  { blend: "sl", examples: ["slide", "sleep"] },
  { blend: "sm", examples: ["small", "smile"] },
  { blend: "sn", examples: ["snail", "snow"] },
  { blend: "sp", examples: ["spoon", "spin"] },
  { blend: "st", examples: ["star", "stop"] },
  { blend: "sw", examples: ["swim", "sweet"] },
  { blend: "tr", examples: ["tree", "train"] },
  { blend: "tw", examples: ["twin", "twig"] },
  { blend: "scr", examples: ["screen", "scrub"] },
  { blend: "shr", examples: ["shrink", "shrimp"] },
  { blend: "spl", examples: ["splash", "split"] },
  { blend: "spr", examples: ["spring", "sprout"] },
  { blend: "squ", examples: ["squid", "squeeze"] },
  { blend: "str", examples: ["street", "strong"] },
  { blend: "thr", examples: ["three", "throw"] },
];
