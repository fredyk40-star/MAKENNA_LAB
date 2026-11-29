import { KG_LEVELS, type KgLevelId } from "@/lib/kg/curriculum";

/**
 * Mini-Quiz & Rewards content.
 *
 * These are blueprint-derived short quizzes, not published lessons. They are
 * seeded through the existing quiz catalog: answer keys live only in
 * `questionOptions.isCorrect`, the attempt DTO omits correctness flags, and
 * the browser submits only option IDs. XP, stars and badges are awarded by the
 * existing ledger-backed quiz flow after the server grades the submission.
 */
export type KgMiniQuizOption = {
  id: string;
  content: string;
  isCorrect: boolean;
};

export type KgMiniQuizQuestion = {
  id: string;
  prompt: string;
  explanation: string;
  questionType: "mcq";
  marks: number;
  options: KgMiniQuizOption[];
};

export type KgMiniQuizSession = {
  id: string;
  title: string;
  questions: KgMiniQuizQuestion[];
};

type OptionInput = readonly [content: string, correct?: boolean];
type QuestionInput = readonly [prompt: string, explanation: string, options: readonly OptionInput[]];

const BANKS: Record<KgLevelId, Record<string, Record<string, QuestionInput[]>>> = {
  kg1: {
    "language-literacy": {
      "Alphabet recognition A–Z": [
        ["Which letter is A?", "A is the first letter shown here.", [["A", true], ["B"], ["C"], ["D"]]],
        ["Which letter is C?", "C is the letter between B and D.", [["C", true], ["A"], ["B"], ["D"]]],
        ["Which letter comes after B?", "C comes after B.", [["C", true], ["A"], ["D"], ["B"]]],
      ],
      "Beginning letter sounds": [
        ["Which picture starts with the sound b?", "Bee starts with b.", [["🐝 bee", true], ["☀️ sun"], ["🐟 fish"], ["🐱 cat"]]],
        ["Which picture starts with the sound m?", "Moon starts with m.", [["🌙 moon", true], ["🦁 lion"], ["🍎 apple"], ["📖 book"]]],
        ["Which picture starts with the sound s?", "Sun starts with s.", [["☀️ sun", true], ["🐝 bee"], ["🐶 dog"], ["🏠 house"]]],
      ],
    },
    mathematics: {
      "Numbers 1–20": [
        ["Which number is ten?", "Ten is written as 10.", [["10", true], ["2"], ["7"], ["20"]]],
        ["What number comes after 12?", "13 comes after 12.", [["13", true], ["10"], ["11"], ["15"]]],
        ["Which number is smallest?", "4 is smaller than 9, 14 and 20.", [["4", true], ["9"], ["14"], ["20"]]],
      ],
      "Basic 2D shapes": [
        ["Which shape has three sides?", "A triangle has three sides.", [["Triangle", true], ["Circle"], ["Square"], ["Star"]]],
        ["Which shape is round?", "A circle is round.", [["Circle", true], ["Triangle"], ["Square"], ["Rectangle"]]],
        ["Which shape has four equal sides?", "A square has four equal sides.", [["Square", true], ["Circle"], ["Triangle"], ["Oval"]]],
      ],
    },
    "our-world": {
      Weather: [
        ["Which weather is hot and bright?", "Sunny weather is hot and bright.", [["Sunny", true], ["Rainy"], ["Cloudy"], ["Windy"]]],
        ["What falls from clouds on a rainy day?", "Rain is water drops from clouds.", [["Water drops", true], ["Stones"], ["Leaves"], ["Sand"]]],
        ["What do we carry when it rains?", "An umbrella keeps us dry in the rain.", [["Umbrella", true], ["Book"], ["Hat"], ["Shoe"]]],
      ],
      "Healthy habits and safety": [
        ["What should we do before eating?", "We wash our hands before eating.", [["Wash our hands", true], ["Run"], ["Shout"], ["Sleep"]]],
        ["How do we cross a road safely?", "We look both ways before crossing.", [["Look both ways", true], ["Close our eyes"], ["Run fast"], ["Play"]]],
        ["Which drink helps us stay healthy?", "Water helps us stay healthy.", [["Water", true], ["Pencils"], ["Shoes"], ["Stones"]]],
      ],
    },
    "creative-arts": {
      "Basic musical instruments": [
        ["Which instrument do you shake?", "A rattle is shaken to make a sound.", [["Rattle", true], ["Book"], ["Chair"], ["Shoe"]]],
        ["Which instrument do you tap with a stick?", "A drum can be tapped with a stick.", [["Drum", true], ["Book"], ["Ball"], ["Flower"]]],
        ["Which sound is made by clapping?", "Clapping uses our hands.", [["Hands", true], ["Pencil"], ["Door"], ["Cup"]]],
      ],
    },
  },
  kg2: {
    "language-literacy": {
      "CVC words": [
        ["Which word is c-a-t?", "c-a-t makes cat.", [["cat", true], ["cot"], ["cut"], ["cap"]]],
        ["Which word is p-e-n?", "p-e-n makes pen.", [["pen", true], ["pin"], ["pan"], ["pet"]]],
        ["Which word is s-u-n?", "s-u-n makes sun.", [["sun", true], ["sit"], ["son"], ["run"]]],
      ],
      "Sight words": [
        ["Which word is “the”?", "The sight word is the.", [["the", true], ["and"], ["go"], ["we"]]],
        ["Which word is “and”?", "The sight word is and.", [["and", true], ["the"], ["you"], ["I"]]],
        ["Which word is “you”?", "The sight word is you.", [["you", true], ["we"], ["go"], ["the"]]],
      ],
    },
    mathematics: {
      "Addition and subtraction within 10": [
        ["What is 4 + 3?", "4 + 3 = 7.", [["7", true], ["6"], ["8"], ["9"]]],
        ["What is 9 − 5?", "9 − 5 = 4.", [["4", true], ["3"], ["5"], ["14"]]],
        ["What is 6 + 2?", "6 + 2 = 8.", [["8", true], ["7"], ["9"], ["10"]]],
      ],
      "2D and introductory 3D shapes": [
        ["Which shape has three sides?", "A triangle has three sides.", [["Triangle", true], ["Square"], ["Circle"], ["Rectangle"]]],
        ["Which solid shape rolls like a ball?", "A sphere rolls like a ball.", [["Sphere", true], ["Cube"], ["Pyramid"], ["Box"]]],
        ["Which solid shape has six square faces?", "A cube has six square faces.", [["Cube", true], ["Sphere"], ["Cone"], ["Cylinder"]]],
      ],
    },
    "environmental-social": {
      "Community helpers": [
        ["Who helps us when we are sick?", "A doctor helps us when we are sick.", [["Doctor", true], ["Farmer"], ["Teacher"], ["Driver"]]],
        ["Who teaches us in school?", "A teacher teaches us in school.", [["Teacher", true], ["Doctor"], ["Chef"], ["Pilot"]]],
        ["Who brings letters to our home?", "A postal worker brings letters.", [["Postal worker", true], ["Dentist"], ["Baker"], ["Nurse"]]],
      ],
      "Good manners": [
        ["What do we say when someone helps us?", "We say thank you.", [["Thank you", true], ["Sorry"], ["Hello"], ["Goodbye"]]],
        ["What do we say after a mistake?", "We say sorry after a mistake.", [["Sorry", true], ["Thank you"], ["Hello"], ["Goodbye"]]],
        ["What do we do when a friend is talking?", "We listen when a friend talks.", [["Listen", true], ["Shout"], ["Interrupt"], ["Walk away"]]],
      ],
    },
    "creative-arts": {
      "Rhythm and sound patterns": [
        ["Which pattern is loud, soft, loud, soft?", "🔊 🔈 🔊 🔈 repeats loud and soft.", [["🔊 🔈 🔊 🔈", true], ["🔊 🔊 🔈 🔈"], ["🔈 🔈 🔊 🔊"], ["🔊 🔈 🔈 🔊"]]],
        ["What comes next: clap, stamp, clap, stamp …?", "The pattern repeats, so clap comes next.", [["Clap", true], ["Jump"], ["Sing"], ["Hum"]]],
        ["Which instrument keeps a steady beat?", "A drum keeps a steady beat.", [["Drum", true], ["Picture book"], ["Crayon"], ["Hat"]]],
      ],
    },
  },
};

const AREA_CODE: Record<string, string> = {
  "language-literacy": "lang",
  mathematics: "math",
  "our-world": "world",
  "environmental-social": "env",
  "creative-arts": "art",
};

/** Stable catalog code shared by the seeder and the KG activity route. */
export function kgMiniQuizQuizCode(levelId: KgLevelId, areaId: string, topicIndex: number): string {
  const areaKey =
    AREA_CODE[areaId] ??
    areaId.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 12);
  return `kg-mq-${levelId}-${areaKey}-${topicIndex}`;
}

/** Topic indexes that have a ready Mini-Quiz bank. */
export function miniQuizTopicIndexes(levelId: KgLevelId, areaId: string): number[] {
  const area = KG_LEVELS[levelId].areas.find((item) => item.id === areaId);
  if (!area) return [];
  return area.topics
    .map((topic, index) => (BANKS[levelId][areaId]?.[topic]?.length ? index : -1))
    .filter((index) => index >= 0);
}

/** Builds a deterministic session, or null when the topic has no reviewed bank. */
export function buildMiniQuizSession(
  levelId: KgLevelId,
  areaId: string,
  topicIndex: number,
): KgMiniQuizSession | null {
  if (!Number.isInteger(topicIndex) || topicIndex < 0) return null;
  const area = KG_LEVELS[levelId].areas.find((item) => item.id === areaId);
  const topic = area?.topics[topicIndex];
  const bank = topic ? BANKS[levelId][areaId]?.[topic] : undefined;
  if (!area || !topic || !bank?.length) return null;

  const sessionId = kgMiniQuizQuizCode(levelId, areaId, topicIndex);
  return {
    id: sessionId,
    title: `Mini-Quiz & Rewards · ${topic}`,
    questions: bank.map(([prompt, explanation, options], questionIndex) => {
      const questionId = `${sessionId}-q${questionIndex + 1}`;
      return {
        id: questionId,
        prompt,
        explanation,
        questionType: "mcq" as const,
        marks: 1,
        options: options.map(([content, correct], optionIndex) => ({
          id: `${questionId}-o${optionIndex + 1}`,
          content,
          isCorrect: Boolean(correct),
        })),
      };
    }),
  };
}

export type KgMiniQuizSeedQuiz = {
  levelId: KgLevelId;
  areaId: string;
  topicIndex: number;
  id: string;
  code: string;
  title: string;
  topic: string;
  minAge: number;
  maxAge: number;
  questions: KgMiniQuizQuestion[];
};

/** Turns reviewed questions into rows for the existing quiz catalog. */
export function kgMiniQuizSeedQuizzes(): KgMiniQuizSeedQuiz[] {
  const quizzes: KgMiniQuizSeedQuiz[] = [];
  for (const levelId of ["kg1", "kg2"] as const) {
    for (const area of KG_LEVELS[levelId].areas) {
      for (const topicIndex of miniQuizTopicIndexes(levelId, area.id)) {
        const session = buildMiniQuizSession(levelId, area.id, topicIndex);
        if (!session) continue;
        const topic = session.title.split(" · ")[1] ?? session.title;
        quizzes.push({
          levelId,
          areaId: area.id,
          topicIndex,
          id: `qz-${session.id}`,
          code: session.id,
          title: session.title,
          topic,
          minAge: levelId === "kg1" ? 4 : 5,
          maxAge: levelId === "kg1" ? 5 : 6,
          questions: session.questions,
        });
      }
    }
  }
  return quizzes;
}
