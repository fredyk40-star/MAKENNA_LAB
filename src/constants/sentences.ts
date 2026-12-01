export type ReadAlongLevel =
  | "Level 1: Short Vowels"
  | "Level 2: Blends & Digraphs"
  | "Level 3: Everyday Stories";

export type ReadAlongSentence = {
  id: string;
  level: ReadAlongLevel;
  focusSound: string;
  text: string;
  emoji: string;
};

export const READ_ALONG_SENTENCES = [
  {
    id: "s-1",
    level: "Level 1: Short Vowels",
    focusSound: "Short a (/æ/)",
    text: "The fat cat sat on a red mat.",
    emoji: "🐱",
  },
  {
    id: "s-2",
    level: "Level 1: Short Vowels",
    focusSound: "Short i (/ɪ/)",
    text: "A big pink pig can dig in the pit.",
    emoji: "🐷",
  },
  {
    id: "s-3",
    level: "Level 1: Short Vowels",
    focusSound: "Short u (/ʌ/)",
    text: "Run in the warm sun and have fun.",
    emoji: "☀️",
  },
  {
    id: "s-4",
    level: "Level 1: Short Vowels",
    focusSound: "Short o (/ɒ/)",
    text: "A hot pot of yam is on the top.",
    emoji: "🍲",
  },
  {
    id: "s-5",
    level: "Level 2: Blends & Digraphs",
    focusSound: "fr / gr blends",
    text: "A green frog sat by the sweet mango.",
    emoji: "🐸",
  },
  {
    id: "s-6",
    level: "Level 2: Blends & Digraphs",
    focusSound: "sh / ch digraphs",
    text: "We see a big fish swim in the deep sea.",
    emoji: "🐟",
  },
  {
    id: "s-7",
    level: "Level 2: Blends & Digraphs",
    focusSound: "dr / tr blends",
    text: "Tap the drum under the tall green tree.",
    emoji: "🥁",
  },
  {
    id: "s-8",
    level: "Level 3: Everyday Stories",
    focusSound: "Long i and long a",
    text: "Fly a bright kite and wave in the blue sky.",
    emoji: "🪁",
  },
  {
    id: "s-9",
    level: "Level 3: Everyday Stories",
    focusSound: "Long e (/iː/)",
    text: "The queen reads a book with a neat pencil.",
    emoji: "👑",
  },
  {
    id: "s-10",
    level: "Level 3: Everyday Stories",
    focusSound: "Mixed review",
    text: "A zebra and a lion walk past the river.",
    emoji: "🦓",
  },
] as const satisfies readonly ReadAlongSentence[];
