import { KG_LEVELS, type KgLevelId } from "@/lib/kg/curriculum";

/**
 * Match & Sort practice content.
 *
 * These blueprint-derived rounds seed the existing quiz catalog. Answer pairs
 * live only in `question_matches`; the attempt DTO gives the child prompt texts
 * and unordered choices, and the server grades the submitted pairs. XP/stars
 * come from the existing ledger-backed quiz flow, never from the browser.
 */
export type KgMatchSortPair = { promptText: string; answerText: string };
export type KgMatchSortRound = {
  id: string;
  prompt: string;
  explanation: string;
  pairs: KgMatchSortPair[];
};
export type KgMatchSortSession = {
  id: string;
  title: string;
  rounds: KgMatchSortRound[];
};

type PairInput = readonly [promptText: string, answerText: string];

function round(
  id: string,
  prompt: string,
  explanation: string,
  pairs: readonly PairInput[],
): KgMatchSortRound {
  return {
    id,
    prompt,
    explanation,
    pairs: pairs.map(([promptText, answerText]) => ({ promptText, answerText })),
  };
}

const BANKS: Record<KgLevelId, Record<string, Record<string, KgMatchSortRound[]>>> = {
  kg1: {
    "language-literacy": {
      "Uppercase and lowercase letters": [
        round("case-abc", "Match each small letter to its big letter.", "A small letter and its capital letter make a pair.", [
          ["small a", "A"],
          ["small b", "B"],
          ["small c", "C"],
        ]),
        round("case-def", "Match each small letter to its big letter.", "Look carefully at the shape of each letter.", [
          ["small d", "D"],
          ["small e", "E"],
          ["small f", "F"],
        ]),
      ],
      "Beginning letter sounds": [
        round("sounds-one", "Match each picture to the sound it starts with.", "Say the picture word slowly and hear the first sound.", [
          ["sun", "s"],
          ["ball", "b"],
          ["fish", "f"],
        ]),
        round("sounds-two", "Match each picture to the sound it starts with.", "The first sound is the sound you hear at the start.", [
          ["mango", "m"],
          ["house", "h"],
          ["dog", "d"],
        ]),
      ],
      "Body, family and home vocabulary": [
        round("home-one", "Sort each word into the right group.", "Body parts, family members and home things belong in different groups.", [
          ["eyes", "Body"],
          ["mother", "Family"],
          ["chair", "Home"],
        ]),
        round("home-two", "Sort each word into the right group.", "Think about where each word belongs.", [
          ["nose", "Body"],
          ["father", "Family"],
          ["door", "Home"],
        ]),
      ],
      "Food, animals, objects and clothing": [
        round("groups-one", "Sort each word into the right group.", "Food, animals, objects and clothing are different groups.", [
          ["banana", "Food"],
          ["goat", "Animal"],
          ["cup", "Object"],
          ["shirt", "Clothing"],
        ]),
        round("groups-two", "Sort each word into the right group.", "More than one word can belong to the same group.", [
          ["rice", "Food"],
          ["bird", "Animal"],
          ["book", "Object"],
          ["shoes", "Clothing"],
        ]),
      ],
    },
    mathematics: {
      "Counting and number recognition": [
        round("count-one", "Match each group of dots to its number.", "Count the dots, then find the matching number.", [
          ["three dots", "3"],
          ["five dots", "5"],
          ["two dots", "2"],
        ]),
        round("count-two", "Match each group of dots to its number.", "Count slowly and check your answer.", [
          ["four dots", "4"],
          ["six dots", "6"],
          ["one dot", "1"],
        ]),
      ],
      "Big/small and tall/short": [
        round("size-one", "Match each picture to its size word.", "Look at the picture and choose the size that describes it.", [
          ["big circle", "Big"],
          ["small circle", "Small"],
          ["tall tree", "Tall"],
          ["short tree", "Short"],
        ]),
      ],
      "More/less and related concepts": [
        round("more-less", "Match each group to the right word.", "More means a bigger group. Less means a smaller group.", [
          ["group with more", "More"],
          ["group with fewer", "Less"],
        ]),
      ],
      "Basic 2D shapes": [
        round("shapes-one", "Match each clue to its shape.", "Use the number of sides or the shape of the outline.", [
          ["round shape", "Circle"],
          ["three sides", "Triangle"],
          ["four equal sides", "Square"],
        ]),
        round("shapes-two", "Match each clue to its shape.", "A wheel is round and a box has square faces.", [
          ["wheel shape", "Circle"],
          ["slice shape", "Triangle"],
          ["box shape", "Square"],
        ]),
      ],
      Colours: [
        round("colours-one", "Match each thing to its colour.", "Think about the colour you usually see.", [
          ["sun", "Yellow"],
          ["grass", "Green"],
          ["sky", "Blue"],
        ]),
        round("colours-two", "Match each thing to its colour.", "Some things share a colour with other things.", [
          ["fire", "Red"],
          ["cloud", "White"],
          ["night", "Black"],
        ]),
      ],
      "Simple patterns": [
        round("patterns", "Match each pattern to its kind.", "Look at what repeats again and again.", [
          ["red blue red blue", "Colour pattern"],
          ["circle square circle square", "Shape pattern"],
          ["big small big small", "Size pattern"],
        ]),
      ],
    },
    "our-world": {
      Weather: [
        round("weather", "Match each day to the weather.", "Think about what you see or feel outside.", [
          ["rainy day", "Rain"],
          ["sunny day", "Sun"],
          ["cloudy day", "Cloud"],
        ]),
      ],
      Transport: [
        round("transport", "Match each clue to its vehicle.", "Think about where the vehicle travels.", [
          ["rides on roads", "Car"],
          ["flies in sky", "Plane"],
          ["sails on water", "Boat"],
        ]),
      ],
      "Healthy habits and safety": [
        round("healthy", "Sort each action into the right group.", "Some actions keep us healthy and some keep us safe.", [
          ["wash hands", "Healthy"],
          ["cross at zebra", "Safe"],
          ["eat vegetables", "Healthy"],
        ]),
      ],
      "Animals and plants": [
        round("living", "Sort each thing into the right group.", "Animals and plants are both living things, but they are different groups.", [
          ["hen", "Animal"],
          ["mango tree", "Plant"],
          ["goat", "Animal"],
        ]),
      ],
    },
    "creative-arts": {
      "Basic musical instruments": [
        round("instruments", "Match each clue to its instrument.", "Think about how you play the instrument.", [
          ["you shake it", "Rattle"],
          ["you blow it", "Flute"],
          ["you hit it", "Drum"],
        ]),
      ],
    },
  },
  kg2: {
    "language-literacy": {
      "Uppercase/lowercase matching": [
        round("case-abc", "Match each small letter to its capital letter.", "The two letters have the same name.", [
          ["small a", "A"],
          ["small b", "B"],
          ["small c", "C"],
        ]),
        round("case-ghi", "Match each small letter to its capital letter.", "Look at the shape and say the letter name.", [
          ["small g", "G"],
          ["small h", "H"],
          ["small i", "I"],
        ]),
      ],
      "Phonics blending": [
        round("blend-one", "Match the sounds to the word they make.", "Push the two parts together to make one word.", [
          ["s plus un", "sun"],
          ["m plus ap", "map"],
          ["r plus at", "rat"],
        ]),
        round("blend-two", "Match the sounds to the word they make.", "Say each part quickly, then say the whole word.", [
          ["p plus en", "pen"],
          ["c plus at", "cat"],
          ["h plus at", "hat"],
        ]),
      ],
      "CVC words": [
        round("cvc-one", "Match the letter sounds to the word.", "Each word has three sounds: consonant, vowel, consonant.", [
          ["c a t", "cat"],
          ["p e n", "pen"],
          ["d o g", "dog"],
        ]),
        round("cvc-two", "Match the letter sounds to the word.", "Blend the three sounds together.", [
          ["s u n", "sun"],
          ["m a p", "map"],
          ["b i g", "big"],
        ]),
      ],
      "Word families": [
        round("family-at", "Sort each word into its word family.", "Words in the same family have the same ending.", [
          ["cat", "at family"],
          ["hat", "at family"],
          ["pen", "en family"],
        ]),
      ],
      "Sight words": [
        round("sight", "Sort each word into the right group.", "These words are useful to know by sight.", [
          ["the", "Sight word"],
          ["and", "Sight word"],
          ["go", "Sight word"],
        ]),
      ],
    },
    mathematics: {
      "Before, after and between": [
        round("order", "Match each clue to the right number.", "Count forward or backward to find the number.", [
          ["before 5", "4"],
          ["after 5", "6"],
          ["between 5 and 7", "6"],
        ]),
      ],
      "Skip counting by 2, 5 and 10": [
        round("skip", "Match each pattern to the next number.", "Keep jumping by the same amount.", [
          ["2, 4, 6, blank", "8"],
          ["5, 10, 15, blank", "20"],
          ["10, 20, 30, blank", "40"],
        ]),
      ],
      "Number words": [
        round("number-words", "Match each number word to its numeral.", "Read the word, then find the matching number.", [
          ["seven", "7"],
          ["twelve", "12"],
          ["twenty", "20"],
        ]),
      ],
      "Addition and subtraction within 10": [
        round("sums", "Match each sum to its answer.", "Work out each sum before you choose.", [
          ["4 plus 3", "7"],
          ["9 minus 2", "7"],
          ["6 plus 2", "8"],
        ]),
      ],
      "2D and introductory 3D shapes": [
        round("shapes", "Match each clue to its shape.", "Look at the faces and sides of each shape.", [
          ["flat round shape", "Circle"],
          ["box shape", "Cube"],
          ["three flat sides", "Triangle"],
        ]),
      ],
      "Days, months, introductory time and money": [
        round("time", "Match each clue to the right answer.", "Use what you know about days, months and time.", [
          ["day after Sunday", "Monday"],
          ["month before March", "February"],
          ["sixty minutes", "One hour"],
        ]),
      ],
    },
    "environmental-social": {
      "Living and non-living things": [
        round("living", "Sort each thing into the right group.", "Living things grow and need food or water.", [
          ["goat", "Living"],
          ["stone", "Non-living"],
          ["tree", "Living"],
        ]),
      ],
      "Plants and animals": [
        round("plants-animals", "Sort each thing into the right group.", "Plants grow in soil and animals can move.", [
          ["mango tree", "Plant"],
          ["lion", "Animal"],
          ["maize", "Plant"],
        ]),
      ],
      "Animal habitats": [
        round("habitats", "Match each animal to where it lives.", "Think about the place where the animal is usually found.", [
          ["fish", "Water"],
          ["bird", "Nest"],
          ["ant", "Soil"],
        ]),
      ],
      "Community helpers": [
        round("helpers", "Match each clue to the community helper.", "Think about the work each person does.", [
          ["helps sick people", "Doctor"],
          ["teaches children", "Teacher"],
          ["keeps order", "Police officer"],
        ]),
      ],
      "Good manners": [
        round("manners", "Sort each action into the right group.", "Good manners show care and respect.", [
          ["say thank you", "Polite"],
          ["share toys", "Kind"],
          ["listen when others talk", "Respectful"],
        ]),
      ],
      "Emotions and social skills": [
        round("emotions", "Match each clue to the feeling.", "Look at what the person is doing or feeling.", [
          ["smiling face", "Happy"],
          ["crying face", "Sad"],
          ["clenched face", "Angry"],
        ]),
      ],
    },
    "creative-arts": {
      "Rhythm and sound patterns": [
        round("rhythm", "Match each pattern to its kind.", "Find what repeats in each pattern.", [
          ["clap stomp clap stomp", "Action pattern"],
          ["loud soft loud soft", "Sound pattern"],
          ["tap tap rest", "Rhythm pattern"],
        ]),
      ],
    },
  },
};

const SESSION_ROUND_COUNT = 2;

/** Topic indexes that have a ready Match & Sort round. */
export function matchSortTopicIndexes(levelId: KgLevelId, areaId: string): number[] {
  const area = KG_LEVELS[levelId].areas.find((item) => item.id === areaId);
  if (!area) return [];
  return area.topics
    .map((topic, index) => (BANKS[levelId][areaId]?.[topic]?.length ? index : -1))
    .filter((index) => index >= 0);
}

/** Builds a deterministic session, or null when the topic has no reviewed round. */
export function buildMatchSortSession(
  levelId: KgLevelId,
  areaId: string,
  topicIndex: number,
): KgMatchSortSession | null {
  if (!Number.isInteger(topicIndex) || topicIndex < 0) return null;
  const area = KG_LEVELS[levelId].areas.find((item) => item.id === areaId);
  const topic = area?.topics[topicIndex];
  const bank = topic ? BANKS[levelId][areaId]?.[topic] : undefined;
  if (!area || !topic || !bank?.length) return null;

  const sessionId = `${levelId}-${areaId}-${topicIndex}`;
  return {
    id: sessionId,
    title: `Match & Sort · ${topic}`,
    rounds: bank.slice(0, SESSION_ROUND_COUNT).map((item, index) => ({
      ...item,
      id: `${sessionId}-${index}`,
    })),
  };
}

export type KgMatchSortSeedQuiz = {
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
    questionType: "matching";
    marks: number;
    matches: KgMatchSortPair[];
  }>;
};

const AREA_CODE: Record<string, string> = {
  "language-literacy": "lang",
  mathematics: "math",
  "our-world": "world",
  "environmental-social": "env",
  "creative-arts": "art",
};

/** Stable catalog code shared by the seeder and the KG activity route. */
export function kgMatchSortQuizCode(levelId: KgLevelId, areaId: string, topicIndex: number): string {
  const areaKey =
    AREA_CODE[areaId] ??
    areaId.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 12);
  return `kg-ms-${levelId}-${areaKey}-${topicIndex}`;
}

/** Turns reviewed rounds into rows for the existing quiz catalog. */
export function kgMatchSortSeedQuizzes(): KgMatchSortSeedQuiz[] {
  const quizzes: KgMatchSortSeedQuiz[] = [];
  for (const levelId of ["kg1", "kg2"] as const) {
    for (const area of KG_LEVELS[levelId].areas) {
      for (const topicIndex of matchSortTopicIndexes(levelId, area.id)) {
        const session = buildMatchSortSession(levelId, area.id, topicIndex);
        if (!session) continue;
        const code = kgMatchSortQuizCode(levelId, area.id, topicIndex);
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
          questions: session.rounds.map((item, questionIndex) => ({
            id: `${code}-q${questionIndex + 1}`,
            prompt: item.prompt,
            explanation: item.explanation,
            questionType: "matching",
            marks: 1,
            matches: item.pairs,
          })),
        });
      }
    }
  }
  return quizzes;
}
