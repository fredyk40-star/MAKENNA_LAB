import { KG_LEVELS, type KgLevelId } from "@/lib/kg/curriculum";

/**
 * Listen & Tap round content.
 *
 * These are blueprint-derived practice items, not published lessons. They are
 * deliberately small and deterministic. This pure module is the reviewed source
 * used to seed the existing quiz catalog: answer keys live only in
 * `questionOptions.isCorrect`, and the browser receives an attempt DTO without
 * correctness flags. XP/stars are awarded by the existing ledger-backed quiz
 * flow after the server grades the submission.
 */
export type KgListenTapChoice = {
  id: string;
  glyph: string;
  label: string;
};

export type KgListenTapRound = {
  id: string;
  prompt: string;
  answerId: string;
  choices: KgListenTapChoice[];
};

export type KgListenTapSession = {
  id: string;
  title: string;
  rounds: KgListenTapRound[];
};

type ChoiceInput = readonly [id: string, glyph: string, label: string];

function round(id: string, prompt: string, answerId: string, choices: readonly ChoiceInput[]): KgListenTapRound {
  return {
    id,
    prompt,
    answerId,
    choices: choices.map(([choiceId, glyph, label]) => ({ id: choiceId, glyph, label })),
  };
}

const BANKS: Record<KgLevelId, Record<string, Record<string, KgListenTapRound[]>>> = {
  kg1: {
    "language-literacy": {
      "Alphabet recognition A–Z": [
        round("a1", "Tap the letter A.", "A", [["A", "A", "A"], ["B", "B", "B"], ["C", "C", "C"], ["D", "D", "D"]]),
        round("a2", "Tap the letter C.", "C", [["D", "D", "D"], ["A", "A", "A"], ["C", "C", "C"], ["B", "B", "B"]]),
        round("a3", "Tap the letter B.", "B", [["B", "B", "B"], ["C", "C", "C"], ["D", "D", "D"], ["A", "A", "A"]]),
      ],
      "Uppercase and lowercase letters": [
        round("u1", "Find the small letter a.", "a", [["a", "a", "small a"], ["A", "A", "big A"], ["d", "d", "small d"], ["b", "b", "small b"]]),
        round("u2", "Find the big letter B.", "B", [["b", "b", "small b"], ["D", "D", "big D"], ["B", "B", "big B"], ["A", "A", "big A"]]),
      ],
      "Beginning letter sounds": [
        round("s1", "Which picture starts with B?", "bee", [["sun", "☀️", "sun"], ["bee", "🐝", "bee"], ["fish", "🐟", "fish"], ["cat", "🐱", "cat"]]),
        round("s2", "Which picture starts with M?", "moon", [["moon", "🌙", "moon"], ["lion", "🦁", "lion"], ["apple", "🍎", "apple"], ["book", "📖", "book"]]),
      ],
      "Body, family and home vocabulary": [
        round("v1", "Tap the hand.", "hand", [["door", "🚪", "door"], ["hand", "✋", "hand"], ["house", "🏠", "house"], ["foot", "🦶", "foot"]]),
        round("v2", "Tap the house.", "house", [["family", "👨‍👩‍👧", "family"], ["hand", "✋", "hand"], ["house", "🏠", "house"], ["eye", "👁️", "eye"]]),
      ],
      "Food, animals, objects and clothing": [
        round("v3", "Tap the apple.", "apple", [["apple", "🍎", "apple"], ["lion", "🦁", "lion"], ["book", "📖", "book"], ["shoe", "👟", "shoe"]]),
        round("v4", "Tap the shoe.", "shoe", [["hat", "🎩", "hat"], ["lion", "🦁", "lion"], ["spoon", "🥄", "spoon"], ["shoe", "👟", "shoe"]]),
      ],
      "Nursery rhymes": [
        round("r1", "Twinkle, twinkle, little what?", "star", [["star", "⭐", "star"], ["moon", "🌙", "moon"], ["fish", "🐟", "fish"], ["sun", "☀️", "sun"]]),
      ],
      "Short stories": [
        round("r2", "Our story had a hen. Which animal was it?", "hen", [["hen", "🐔", "hen"], ["cow", "🐄", "cow"], ["cat", "🐱", "cat"], ["dog", "🐶", "dog"]]),
      ],
      "Phonics blending and digraphs": [
        round("k1b1", "The sounds S, H make which word?", "ship", [["ship", "🚢", "ship"], ["dog", "🐶", "dog"], ["cat", "🐱", "cat"], ["bird", "🐦", "bird"]]),
        round("k1b2", "The sounds C, A, T make which word?", "cat", [["cat", "🐱", "cat"], ["bat", "🦇", "bat"], ["hat", "🎩", "hat"], ["rat", "🐀", "rat"]]),
      ],
    },
    mathematics: {
      "Numbers 1–20": [
        round("n1", "Tap the number three.", "3", [["1", "1", "one"], ["2", "2", "two"], ["3", "3", "three"], ["4", "4", "four"]]),
        round("n2", "Tap the number seven.", "7", [["7", "7", "seven"], ["5", "5", "five"], ["9", "9", "nine"], ["6", "6", "six"]]),
      ],
      "Counting and number recognition": [
        round("c1", "Tap three stars.", "three", [["one", "⭐", "one star"], ["two", "⭐⭐", "two stars"], ["three", "⭐⭐⭐", "three stars"], ["four", "⭐⭐⭐⭐", "four stars"]]),
        round("c2", "Tap two apples.", "two", [["four", "🍎🍎🍎🍎", "four apples"], ["one", "🍎", "one apple"], ["two", "🍎🍎", "two apples"], ["three", "🍎🍎🍎", "three apples"]]),
      ],
      "More/less and related concepts": [
        round("m1", "Tap the group with more apples.", "more", [["less", "🍎🍎", "two apples"], ["more", "🍎🍎🍎🍎", "four apples"]]),
      ],
      "Basic 2D shapes": [
        round("sh1", "Tap the circle.", "circle", [["square", "🟦", "square"], ["circle", "🟡", "circle"], ["triangle", "🔺", "triangle"], ["star", "⭐", "star"]]),
        round("sh2", "Tap the triangle.", "triangle", [["star", "⭐", "star"], ["circle", "🟡", "circle"], ["triangle", "🔺", "triangle"], ["square", "🟦", "square"]]),
      ],
      Colours: [
        round("col1", "Tap the red fruit.", "apple", [["banana", "🍌", "yellow banana"], ["apple", "🍎", "red apple"], ["leaf", "🍃", "green leaf"], ["berry", "🫐", "blue berry"]]),
      ],
    },
    "our-world": {
      Weather: [
        round("w1", "Tap the sun.", "sun", [["sun", "☀️", "sun"], ["cloud", "☁️", "cloud"], ["rain", "🌧️", "rain"], ["wind", "🌬️", "wind"]]),
        round("w2", "Tap the rain.", "rain", [["snow", "❄️", "snow"], ["wind", "🌬️", "wind"], ["rain", "🌧️", "rain"], ["sun", "☀️", "sun"]]),
      ],
      Transport: [
        round("t1", "Tap the bus.", "bus", [["boat", "⛵", "boat"], ["bike", "🚲", "bike"], ["bus", "🚌", "bus"], ["car", "🚗", "car"]]),
        round("t2", "Tap the boat.", "boat", [["car", "🚗", "car"], ["bus", "🚌", "bus"], ["plane", "✈️", "plane"], ["boat", "⛵", "boat"]]),
      ],
      "Healthy habits and safety": [
        round("h1", "Tap the toothbrush.", "toothbrush", [["helmet", "⛑️", "helmet"], ["toothbrush", "🪥", "toothbrush"], ["soap", "🧼", "soap"], ["water", "💧", "water"]]),
      ],
      "Animals and plants": [
        round("ap1", "Tap the flower.", "flower", [["lion", "🦁", "lion"], ["tree", "🌳", "tree"], ["flower", "🌸", "flower"], ["dog", "🐶", "dog"]]),
      ],
    },
    "creative-arts": {
      "Basic musical instruments": [
        round("i1", "Tap the drum.", "drum", [["piano", "🎹", "piano"], ["drum", "🥁", "drum"], ["guitar", "🎸", "guitar"], ["flute", "🪈", "flute"]]),
        round("i2", "Tap the guitar.", "guitar", [["flute", "🪈", "flute"], ["drum", "🥁", "drum"], ["guitar", "🎸", "guitar"], ["piano", "🎹", "piano"]]),
      ],
    },
  },
  kg2: {
    "language-literacy": {
      "Alphabet mastery": [
        round("k2a1", "Tap the letter M.", "M", [["W", "W", "W"], ["N", "N", "N"], ["M", "M", "M"], ["A", "A", "A"]]),
        round("k2a2", "Tap the letter P.", "P", [["P", "P", "P"], ["R", "R", "R"], ["B", "B", "B"], ["Q", "Q", "Q"]]),
      ],
      "Uppercase/lowercase matching": [
        round("k2u1", "Find the small letter q.", "q", [["p", "p", "small p"], ["g", "g", "small g"], ["q", "q", "small q"], ["d", "d", "small d"]]),
      ],
      "Phonics blending": [
        round("k2p1", "C, A, T. Which word did we make?", "cat", [["cap", "🧢", "cap"], ["cat", "🐱", "cat"], ["car", "🚗", "car"], ["cot", "🛏️", "cot"]]),
        round("k2p2", "S, U, N. Which word did we make?", "sun", [["sun", "☀️", "sun"], ["sit", "🪑", "sit"], ["sat", "🐱", "sat"], ["fun", "🎈", "fun"]]),
      ],
      "CVC words": [
        round("k2c1", "Tap the word pen.", "pen", [["pan", "🍳", "pan"], ["pin", "📌", "pin"], ["pen", "🖊️", "pen"], ["pig", "🐷", "pig"]]),
        round("k2c2", "Tap the word pig.", "pig", [["pen", "🖊️", "pen"], ["pig", "🐷", "pig"], ["pin", "📌", "pin"], ["pan", "🍳", "pan"]]),
      ],
      "Word families": [
        round("k2f1", "From the AT family, tap cat.", "cat", [["cat", "🐱", "cat"], ["dog", "🐶", "dog"], ["sun", "☀️", "sun"], ["fish", "🐟", "fish"]]),
      ],
      "Introductory digraphs and blends": [
        round("k2d1", "Tap the word ship.", "ship", [["sheep", "🐑", "sheep"], ["ship", "🚢", "ship"], ["chip", "🍟", "chip"], ["shop", "🏪", "shop"]]),
      ],
      "Simple sentences and comprehension": [
        round("k2s1", "The dog runs. Who runs?", "dog", [["bird", "🐦", "bird"], ["fish", "🐟", "fish"], ["dog", "🐶", "dog"], ["cat", "🐱", "cat"]]),
      ],
      "Phonics sound groups and blending": [
        round("k2ps1", "Tap the word cake.", "cake", [["cake", "🧁", "cake"], ["cap", "🧢", "cap"], ["cane", "🦮", "cane"], ["cave", "🦇", "cave"]]),
        round("k2ps2", "The sounds S, H, E make which word?", "she", [["she", "👱‍♀️", "she"], ["sea", "🌊", "sea"], ["see", "👀", "see"], ["sue", "👩", "sue"]]),
        round("k2ps3", "The sounds F, L, A make which word?", "flag", [["flag", "🚩", "flag"], ["lag", "🏳️", "lag"], ["bag", "👜", "bag"], ["wag", "🐕", "wag"]]),
      ],
      "Long vowel sound groups": [
        round("k2lv1", "Tap the word rain.", "rain", [["cloud", "☁️", "cloud"], ["sun", "☀️", "sun"], ["rain", "🌧️", "rain"], ["snow", "❄️", "snow"]]),
        round("k2lv2", "Tap the word moon.", "moon", [["sun", "☀️", "sun"], ["moon", "🌙", "moon"], ["star", "⭐", "star"], ["sky", "☁️", "sky"]]),
        round("k2lv3", "Tap the word tree.", "tree", [["tree", "🌳", "tree"], ["plant", "🌱", "plant"], ["flower", "🌸", "flower"], ["grass", "🌿", "grass"]]),
      ],
      "Consonant clusters and blending": [
        round("k2cl1", "The sounds S, T, R make which word?", "star", [["star", "⭐", "star"], ["sun", "☀️", "sun"], ["map", "🗺️", "map"], ["pen", "🖊️", "pen"]]),
        round("k2cl2", "The sounds C, L, A make which word?", "clap", [["clap", "👏", "clap"], ["cap", "🧢", "cap"], ["pen", "🖊️", "pen"], ["dog", "🐶", "dog"]]),
      ],
    },
    mathematics: {
      "Number recognition and tracing 1–50": [
        round("k2n1", "Tap the number twenty-seven.", "27", [["17", "17", "seventeen"], ["27", "27", "twenty-seven"], ["37", "37", "thirty-seven"], ["47", "47", "forty-seven"]]),
      ],
      "Counting to 100": [
        round("k2n2", "Tap the number fifty.", "50", [["40", "40", "forty"], ["60", "60", "sixty"], ["50", "50", "fifty"], ["70", "70", "seventy"]]),
      ],
      "Before, after and between": [
        round("k2b1", "What number comes after eight?", "9", [["7", "7", "seven"], ["8", "8", "eight"], ["9", "9", "nine"], ["10", "10", "ten"]]),
      ],
      "Skip counting by 2, 5 and 10": [
        round("k2k1", "Two, four, six. What comes next?", "8", [["7", "7", "seven"], ["8", "8", "eight"], ["9", "9", "nine"], ["10", "10", "ten"]]),
      ],
      "Number words": [
        round("k2w1", "Tap the word seven.", "7", [["6", "6", "six"], ["8", "8", "eight"], ["7", "7", "seven"], ["9", "9", "nine"]]),
      ],
      "Addition and subtraction within 10": [
        round("k2sum1", "Three plus two is what?", "5", [["4", "4", "four"], ["5", "5", "five"], ["6", "6", "six"], ["7", "7", "seven"]]),
      ],
      "Days, months, introductory time and money": [
        round("k2day1", "Which day comes after Monday?", "Tuesday", [["Sunday", "Sunday", "Sunday"], ["Tuesday", "Tuesday", "Tuesday"], ["Friday", "Friday", "Friday"], ["Saturday", "Saturday", "Saturday"]]),
      ],
    },
    "environmental-social": {
      "Living and non-living things": [
        round("k2l1", "Tap something living.", "tree", [["chair", "🪑", "chair"], ["tree", "🌳", "tree"], ["stone", "🪨", "stone"], ["car", "🚗", "car"]]),
      ],
      "Plants and animals": [
        round("k2p1", "Tap the plant.", "tree", [["dog", "🐶", "dog"], ["fish", "🐟", "fish"], ["tree", "🌳", "tree"], ["stone", "🪨", "stone"]]),
      ],
      "Animal habitats": [
        round("k2h1", "Where does a fish live?", "water", [["water", "🌊", "water"], ["tree", "🌳", "tree"], ["desert", "🏜️", "desert"], ["ice", "🧊", "ice"]]),
      ],
      "Community helpers": [
        round("k2c1", "Who helps when you are sick?", "doctor", [["driver", "🚗", "driver"], ["doctor", "🩺", "doctor"], ["farmer", "🌾", "farmer"], ["chef", "👨‍🍳", "chef"]]),
      ],
      "Good manners": [
        round("k2m1", "What do you say when someone helps you?", "thank you", [["sorry", "Sorry", "sorry"], ["thank you", "Thank you", "thank you"], ["hello", "Hello", "hello"], ["goodbye", "Goodbye", "goodbye"]]),
      ],
      "Emotions and social skills": [
        round("k2e1", "Tap the happy face.", "happy", [["sad", "😢", "sad"], ["angry", "😡", "angry"], ["happy", "😊", "happy"], ["sleepy", "😴", "sleepy"]]),
      ],
    },
    "creative-arts": {
      "Rhythm and sound patterns": [
        round("k2r1", "Which instrument makes a loud drum beat?", "drum", [["flute", "🪈", "flute"], ["drum", "🥁", "drum"], ["piano", "🎹", "piano"], ["guitar", "🎸", "guitar"]]),
      ],
      "Story retell with picture prompts": [
        round("k2r2", "In our story, who found the shell?", "child", [["child", "🧒", "child"], ["lion", "🦁", "lion"], ["bird", "🐦", "bird"], ["fish", "🐟", "fish"]]),
      ],
    },
  },
};

const SESSION_ROUND_COUNT = 3;

/** Short area keys keep catalog ids inside the 36-char varchar schema. */
const AREA_CODE: Record<string, string> = {
  "language-literacy": "lang",
  mathematics: "math",
  "our-world": "world",
  "environmental-social": "env",
  "creative-arts": "art",
};

/** Topic indexes that have a ready Listen & Tap practice round. */
export function listenTapTopicIndexes(levelId: KgLevelId, areaId: string): number[] {
  const area = KG_LEVELS[levelId].areas.find((item) => item.id === areaId);
  if (!area) return [];
  return area.topics
    .map((topic, index) => (BANKS[levelId][areaId]?.[topic]?.length ? index : -1))
    .filter((index) => index >= 0);
}

/**
 * Builds a deterministic session for one blueprint topic. Returns null when the
 * topic has no reviewed audio round yet, so callers never show a fake activity.
 */
export function buildListenTapSession(levelId: KgLevelId, areaId: string, topicIndex: number): KgListenTapSession | null {
  if (!Number.isInteger(topicIndex) || topicIndex < 0) return null;
  const area = KG_LEVELS[levelId].areas.find((item) => item.id === areaId);
  const topic = area?.topics[topicIndex];
  const bank = topic ? BANKS[levelId][areaId]?.[topic] : undefined;
  if (!area || !topic || !bank?.length) return null;

  const sessionId = `${levelId}-${areaId}-${topicIndex}`;
  return {
    id: sessionId,
    title: `Listen & Tap · ${topic}`,
    rounds: bank.slice(0, SESSION_ROUND_COUNT).map((item, index) => ({
      ...item,
      id: `${sessionId}-${index}`,
    })),
  };
}

export type KgListenTapSeedQuiz = {
  levelId: KgLevelId;
  areaId: string;
  topicIndex: number;
  id: string;
  code: string;
  title: string;
  topic: string;
  minAge: number;
  maxAge: number;
  questions: Array<{
    id: string;
    prompt: string;
    explanation: string;
    options: Array<{ id: string; content: string; isCorrect: boolean }>;
  }>;
};

/** Stable catalog code shared by the seeder and the KG activity route. */
export function kgListenTapQuizCode(levelId: KgLevelId, areaId: string, topicIndex: number): string {
  const areaKey =
    AREA_CODE[areaId] ??
    areaId.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 12);
  return `kg-lt-${levelId}-${areaKey}-${topicIndex}`;
}

/**
 * Turns the reviewed practice rounds into rows for the existing quiz catalog.
 * Answers live only in `questionOptions.isCorrect`; the activity API strips
 * them from every attempt DTO and grades on the server.
 */
export function kgListenTapSeedQuizzes(): KgListenTapSeedQuiz[] {
  const quizzes: KgListenTapSeedQuiz[] = [];
  for (const levelId of ["kg1", "kg2"] as const) {
    for (const area of KG_LEVELS[levelId].areas) {
      for (const topicIndex of listenTapTopicIndexes(levelId, area.id)) {
        const session = buildListenTapSession(levelId, area.id, topicIndex);
        if (!session) continue;
        const code = kgListenTapQuizCode(levelId, area.id, topicIndex);
        const topic = session.title.split(" · ")[1] ?? session.title;
        quizzes.push({
          levelId,
          areaId: area.id,
          topicIndex,
          id: `qz-${code}`,
          code,
          title: session.title,
          topic,
          minAge: levelId === "kg1" ? 4 : 5,
          maxAge: levelId === "kg1" ? 5 : 6,
          questions: session.rounds.map((roundItem, questionIndex) => ({
            id: `${code}-q${questionIndex + 1}`,
            prompt: roundItem.prompt,
            explanation: "Listen again, then tap the card you heard.",
            options: roundItem.choices.map((choice, optionIndex) => ({
              id: `${code}-q${questionIndex + 1}-o${optionIndex + 1}`,
              content: choice.glyph === choice.label ? choice.glyph : `${choice.glyph} ${choice.label}`,
              isCorrect: choice.id === roundItem.answerId,
            })),
          })),
        });
      }
    }
  }
  return quizzes;
}
