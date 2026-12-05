import { engineForGameType, type GameEngine } from "./catalog";
import { generateContentPack } from "./content-packs";
import { generateBankPayload, type BankQuestion } from "./question-bank";
import { shuffled, type RandomFn } from "./random";

/**
 * Pure game generation and grading helpers.
 *
 * Nothing here touches the database or the network so the rules can be unit
 * tested. Randomness is injectable to keep tests deterministic.
 */

export type { RandomFn };
export { shuffled };

export type AgeBand = "5-7" | "8-11" | "12-15";

export type GeneratedItem = {
  itemId: string;
  prompt: string;
  choices?: string[];
  image?: string;
  /** Short reading passage shown above a comprehension question. */
  passage?: string;
  /** Valid bucket labels for sorting games. */
  buckets?: string[];
  /** When true, array answers are compared in sequence. */
  ordered?: boolean;
  answer: string | string[];
  pairId?: string;
  explanation: string;
};

export type GamePayload = { engine: GameEngine; items: GeneratedItem[] };

export function ageBand(ageYears: number): AgeBand {
  if (ageYears <= 7) return "5-7";
  if (ageYears <= 11) return "8-11";
  return "12-15";
}

function normalise(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.,!?;:'"]/g, "");
}

function mathsItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return Array.from({ length: count }, (_, index) => {
    const a = 1 + Math.floor(random() * (band === "5-7" ? 9 : 19));
    const b = 1 + Math.floor(random() * (band === "5-7" ? 9 : 12));
    let prompt: string;
    let answer: number;
    let explanation: string;
    if (band === "12-15" && index % 3 === 2) {
      const x = 2 + Math.floor(random() * 8);
      const result = a + b;
      prompt = `Solve for x: ${x}x = ${x * result}`;
      answer = result;
      explanation = `Divide both sides by ${x} to find x = ${result}.`;
    } else if (band !== "5-7" && index % 3 === 1) {
      prompt = `${a} × ${b}`;
      answer = a * b;
      explanation = `${a} groups of ${b} makes ${answer}.`;
    } else {
      prompt = `${a} + ${b}`;
      answer = a + b;
      explanation = `Add ${a} and ${b} to get ${answer}.`;
    }
    return { itemId: `m${index + 1}`, prompt, answer: String(answer), explanation };
  });
}

const WORD_PAIRS: Record<AgeBand, Array<[string, string]>> = {
  "5-7": [
    ["sun", "the bright light in the sky"],
    ["rain", "water falling from clouds"],
    ["ship", "a boat that travels on water"],
    ["tree", "a plant with a trunk and leaves"],
    ["bird", "an animal that can fly"],
    ["fish", "an animal that lives in water"],
  ],
  "8-11": [
    ["habitat", "the natural home of a plant or animal"],
    ["energy", "the ability to do work"],
    ["fraction", "part of a whole"],
    ["evidence", "facts that support an idea"],
    ["gravity", "the force that pulls things down"],
    ["sentence", "a group of words that makes complete sense"],
  ],
  "12-15": [
    ["photosynthesis", "plants making food using light"],
    ["variable", "a symbol that stands for a value"],
    ["ecosystem", "living things and their environment"],
    ["iteration", "repeating steps in a process"],
    ["hypothesis", "a testable explanation"],
    ["function", "a block of code that performs a task"],
  ],
};

function wordItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  const pool = shuffled(WORD_PAIRS[band], random).slice(0, Math.min(count, WORD_PAIRS[band].length));
  const choices = shuffled(
    pool.map((pair) => pair[1]!),
    random,
  );
  return pool.map((pair, index) => ({
    itemId: `w${index + 1}`,
    prompt: pair[0]!,
    choices,
    answer: pair[1]!,
    explanation: `${pair[0]} means ${pair[1]}.`,
  }));
}

const CARD_IMAGES = ["🌞", "🌈", "⭐", "🍎", "🐻", "🚀", "🎈", "🌊", "🐝", "📚", "🎵", "🧩"];

function memoryItems(count: number, random: RandomFn): GeneratedItem[] {
  const pairs = shuffled(CARD_IMAGES, random).slice(0, Math.min(count, CARD_IMAGES.length));
  const items: GeneratedItem[] = [];
  pairs.forEach((image, index) => {
    const pairId = `pair${index + 1}`;
    items.push(
      {
        itemId: `c${index * 2 + 1}`,
        prompt: "Find the matching pair",
        image,
        answer: [`c${index * 2 + 1}`, `c${index * 2 + 2}`],
        pairId,
        explanation: `${image} matches itself.`,
      },
      {
        itemId: `c${index * 2 + 2}`,
        prompt: "Find the matching pair",
        image,
        answer: [`c${index * 2 + 1}`, `c${index * 2 + 2}`],
        pairId,
        explanation: `${image} matches itself.`,
      },
    );
  });
  return shuffled(items, random);
}

const SCIENCE_QUESTIONS: Record<AgeBand, Array<[string, string, string]>> = {
  "5-7": [
    ["Which part of a plant takes in water?", "roots", "Roots absorb water from the soil."],
    ["What do bees make?", "honey", "Bees make honey from nectar."],
    ["Which one is a living thing?", "tree", "A tree grows and needs food and water."],
  ],
  "8-11": [
    ["What force keeps us on the ground?", "gravity", "Gravity pulls objects toward Earth."],
    ["What gas do plants take in?", "carbon dioxide", "Plants use carbon dioxide to make food."],
    ["What is the centre of an atom called?", "nucleus", "The nucleus sits at the centre of an atom."],
  ],
  "12-15": [
    ["What process turns light energy into chemical energy?", "photosynthesis", "Photosynthesis uses light to make glucose."],
    ["What is the smallest unit of life?", "cell", "Cells are the basic units of living things."],
    ["Which law says every action has an equal reaction?", "newton's third law", "Newton's third law describes action and reaction forces."],
  ],
};

function scienceItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  const pool = shuffled(SCIENCE_QUESTIONS[band], random).slice(0, Math.min(count, SCIENCE_QUESTIONS[band].length));
  return pool.map((entry, index) => ({
    itemId: `s${index + 1}`,
    prompt: entry[0]!,
    answer: entry[1]!,
    explanation: entry[2]!,
  }));
}

function patternItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  return Array.from({ length: count }, (_, index) => {
    const start = 1 + Math.floor(random() * 9);
    const step = band === "5-7" ? 2 : 2 + Math.floor(random() * 5);
    const sequence = Array.from({ length: 4 }, (_, position) => start + position * step);
    return {
      itemId: `p${index + 1}`,
      prompt: `${sequence.join(", ")}, ?`,
      answer: String(start + 4 * step),
      explanation: `Each number increases by ${step}.`,
    };
  });
}

const CODING_QUESTIONS: Array<[string, string, string]> = [
  ["If x = 4, what is x + 3?", "7", "Add 3 to the value of x."],
  ["A loop repeats its steps. How many times does 3 steps repeat in 2 loops?", "6", "3 steps × 2 loops = 6 steps."],
  ["What does true AND false equal?", "false", "AND is only true when both values are true."],
  ["If a = 2 and b = 5, what is a × b?", "10", "Multiply the two values."],
  ["Which value makes `x > 10` true?", "11", "11 is greater than 10."],
  ["What is the result of 8 ÷ 2?", "4", "Divide 8 into 2 equal groups."],
];

function codingItems(count: number, band: AgeBand, random: RandomFn): GeneratedItem[] {
  const selected = shuffled(CODING_QUESTIONS, random).slice(0, Math.min(count, CODING_QUESTIONS.length));
  if (band === "5-7") {
    return selected.slice(0, Math.min(count, 3)).map((entry, index) => ({
      itemId: `k${index + 1}`,
      prompt: entry[0],
      answer: entry[1],
      explanation: entry[2],
    }));
  }
  return selected.map((entry, index) => ({
    itemId: `k${index + 1}`,
    prompt: entry[0],
    answer: entry[1],
    explanation: entry[2],
  }));
}

/** Content caps per age band keep rounds short for younger learners. */
function cappedCount(count: number, band: AgeBand): number {
  return band === "5-7" ? Math.min(count, 4) : Math.min(count, 8);
}

export type GeneratePayloadOptions = {
  engine: GameEngine;
  count: number;
  band: AgeBand;
  /** Developer game type used to pick a content pack. */
  gameType?: string;
  /** Developer-authored questions; usable rows replace generated content. */
  bank?: readonly BankQuestion[];
};

export function generatePayload(
  options: GeneratePayloadOptions,
  random: RandomFn = Math.random,
): GamePayload {
  const { engine, count, band, gameType, bank } = options;
  const capped = cappedCount(count, band);

  // A developer question bank wins over packed and generated content. Rows
  // that do not fit the engine are skipped, and an empty result falls through.
  if (bank?.length) {
    const items = generateBankPayload(engine, bank, capped, random);
    if (items) return { engine, items };
  }

  // Content packs only apply when the record still plays its catalog engine;
  // an explicit config.engine override falls through to that engine's content.
  if (gameType && engineForGameType(gameType) === engine) {
    const content = generateContentPack(gameType, capped, band, random);
    if (content) return { engine, items: content };
  }

  switch (engine) {
    case "word-matching":
      return { engine, items: wordItems(capped, band, random) };
    case "memory-cards":
      return { engine, items: memoryItems(Math.min(capped, 6), random) };
    case "science-challenge":
      return { engine, items: scienceItems(capped, band, random) };
    case "pattern-recognition":
      return { engine, items: patternItems(capped, band, random) };
    case "coding-logic":
      return { engine, items: codingItems(capped, band, random) };
    case "ordering":
      return { engine, items: generateContentPack("story-order", capped, band, random) ?? [] };
    case "sorting":
      return { engine, items: generateContentPack("living-nonliving", capped, band, random) ?? [] };
    case "choice-quiz":
    default:
      return { engine, items: mathsItems(capped, band, random) };
  }
}

export function parsePayload(value: unknown): GamePayload | null {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== "object") return null;
  const raw = parsed as Record<string, unknown>;
  if (!Array.isArray(raw.items)) return null;
  return raw as unknown as GamePayload;
}

/**
 * Grades one submitted item.
 *
 * Array answers are scored in sequence when `ordered` is set (word and step
 * ordering) and as an unordered set otherwise (memory cards).
 */
export function gradeItem(
  item: GeneratedItem,
  response: string | string[] | undefined,
): { isCorrect: boolean; explanation: string } {
  if (Array.isArray(item.answer)) {
    const submitted = Array.isArray(response) ? response.map(String) : [];
    const isCorrect =
      submitted.length === item.answer.length &&
      (item.ordered
        ? submitted.every((value, index) => normalise(value) === normalise(item.answer[index]!))
        : submitted.every((value) => item.answer.includes(value)));
    return { isCorrect, explanation: item.explanation };
  }
  const value = Array.isArray(response) ? response[0] : response;
  return { isCorrect: normalise(value ?? "") === normalise(item.answer), explanation: item.explanation };
}
