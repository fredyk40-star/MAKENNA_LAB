import { KG_LEVELS, type KgLevelId } from "@/lib/kg/curriculum";

/**
 * Build & Spell practice content.
 *
 * Each round is seeded as an existing `matching` quiz question whose DB-held
 * pairs are position → tile. The browser receives only position prompts and
 * shuffled tile choices; the quiz service grades the submitted order, so XP
 * and stars stay ledger-backed. KG1 uses the concrete modes first; KG2 builds
 * phonics, CVC, digraph and sight words.
 */
export type KgBuildSpellTile = { position: number; value: string };

export type KgBuildSpellRound = {
  id: string;
  word: string;
  hint: string;
  tiles: KgBuildSpellTile[];
};

export type KgBuildSpellSession = {
  id: string;
  title: string;
  rounds: KgBuildSpellRound[];
};

function round(id: string, word: string, hint: string, tiles: readonly string[]): KgBuildSpellRound {
  return {
    id,
    word,
    hint,
    tiles: tiles.map((value, index) => ({ position: index + 1, value })),
  };
}

const POSITION_LABELS = ["First tile", "Second tile", "Third tile", "Fourth tile", "Fifth tile"] as const;

const BANKS: Record<KgLevelId, Record<string, Record<string, KgBuildSpellRound[]>>> = {
  kg1: {},
  kg2: {
    "language-literacy": {
      "Phonics blending": [
        round("blend-sun", "sun", "s … un … sun", ["s", "un"]),
        round("blend-map", "map", "m … ap … map", ["m", "ap"]),
        round("blend-rat", "rat", "r … at … rat", ["r", "at"]),
      ],
      "CVC words": [
        round("cvc-cat", "cat", "c … a … t … cat", ["c", "a", "t"]),
        round("cvc-pen", "pen", "p … e … n … pen", ["p", "e", "n"]),
        round("cvc-dog", "dog", "d … o … g … dog", ["d", "o", "g"]),
        round("cvc-sun", "sun", "s … u … n … sun", ["s", "u", "n"]),
        round("cvc-map", "map", "m … a … p … map", ["m", "a", "p"]),
        round("cvc-big", "big", "b … i … g … big", ["b", "i", "g"]),
      ],
      "Word families": [
        round("family-cat", "cat", "c … at … cat", ["c", "at"]),
        round("family-hat", "hat", "h … at … hat", ["h", "at"]),
        round("family-mat", "mat", "m … at … mat", ["m", "at"]),
        round("family-pen", "pen", "p … en … pen", ["p", "en"]),
        round("family-ten", "ten", "t … en … ten", ["t", "en"]),
        round("family-hen", "hen", "h … en … hen", ["h", "en"]),
      ],
      "Introductory digraphs and blends": [
        round("digraph-ship", "ship", "sh … i … p … ship", ["sh", "i", "p"]),
        round("digraph-chair", "chair", "ch … ai … r … chair", ["ch", "ai", "r"]),
        round("blend-stop", "stop", "st … o … p … stop", ["st", "o", "p"]),
        round("blend-frog", "frog", "fr … o … g … frog", ["fr", "o", "g"]),
      ],
      "Sight words": [
        round("sight-the", "the", "t … h … e … the", ["t", "h", "e"]),
        round("sight-and", "and", "a … n … d … and", ["a", "n", "d"]),
        round("sight-go", "go", "g … o … go", ["g", "o"]),
        round("sight-you", "you", "y … o … u … you", ["y", "o", "u"]),
        round("sight-we", "we", "w … e … we", ["w", "e"]),
      ],
      "Guided writing": [
        round("write-cat", "cat", "Build the word you would write after I see a …", ["c", "a", "t"]),
        round("write-dog", "dog", "Build the word you would write after The big …", ["d", "o", "g"]),
      ],
    },
  },
};

const SESSION_ROUND_COUNT = 4;

/** Topic indexes that have a ready Build & Spell bank. */
export function buildSpellTopicIndexes(levelId: KgLevelId, areaId: string): number[] {
  const area = KG_LEVELS[levelId].areas.find((item) => item.id === areaId);
  if (!area) return [];
  return area.topics
    .map((topic, index) => (BANKS[levelId][areaId]?.[topic]?.length ? index : -1))
    .filter((index) => index >= 0);
}

/** Builds a deterministic session, or null when the topic has no reviewed word bank. */
export function buildBuildSpellSession(
  levelId: KgLevelId,
  areaId: string,
  topicIndex: number,
): KgBuildSpellSession | null {
  if (!Number.isInteger(topicIndex) || topicIndex < 0) return null;
  const area = KG_LEVELS[levelId].areas.find((item) => item.id === areaId);
  const topic = area?.topics[topicIndex];
  const bank = topic ? BANKS[levelId][areaId]?.[topic] : undefined;
  if (!area || !topic || !bank?.length) return null;

  const sessionId = `${levelId}-${areaId}-${topicIndex}`;
  return {
    id: sessionId,
    title: `Build & Spell · ${topic}`,
    rounds: bank.slice(0, SESSION_ROUND_COUNT).map((item, index) => ({
      ...item,
      id: `${sessionId}-${index}`,
    })),
  };
}

export type KgBuildSpellSeedQuiz = {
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
    matches: Array<{ promptText: string; answerText: string }>;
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
export function kgBuildSpellQuizCode(levelId: KgLevelId, areaId: string, topicIndex: number): string {
  const areaKey =
    AREA_CODE[areaId] ??
    areaId.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 12);
  return `kg-bs-${levelId}-${areaKey}-${topicIndex}`;
}

/** Turns reviewed words into rows for the existing quiz catalog. */
export function kgBuildSpellSeedQuizzes(): KgBuildSpellSeedQuiz[] {
  const quizzes: KgBuildSpellSeedQuiz[] = [];
  for (const levelId of ["kg1", "kg2"] as const) {
    for (const area of KG_LEVELS[levelId].areas) {
      for (const topicIndex of buildSpellTopicIndexes(levelId, area.id)) {
        const session = buildBuildSpellSession(levelId, area.id, topicIndex);
        if (!session) continue;
        const code = kgBuildSpellQuizCode(levelId, area.id, topicIndex);
        const topic = session.title.split(" · ")[1] ?? session.title;
        quizzes.push({
          levelId,
          areaId: area.id,
          topicIndex,
          id: `qz-${code}`,
          code,
          title: session.title,
          topic,
          minAge: 5,
          maxAge: 6,
          questions: session.rounds.map((item, questionIndex) => ({
            id: `${code}-q${questionIndex + 1}`,
            prompt: `Build the word: ${item.hint}`,
            explanation: `The word is ${item.word}.`,
            questionType: "matching",
            marks: 1,
            matches: item.tiles.map((tile, tileIndex) => ({
              promptText: POSITION_LABELS[tileIndex] ?? `Tile ${tile.position}`,
              answerText: tile.value,
            })),
          })),
        });
      }
    }
  }
  return quizzes;
}
