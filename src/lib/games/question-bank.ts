import type { GameEngine } from "./catalog";
import type { GeneratedItem, RandomFn } from "./engines";
import { shuffled } from "./random";

/**
 * Pure helpers for developer-authored game question banks.
 *
 * A bank row mirrors the playable shape of a generated item, but rows are
 * authored independently so they may be incomplete or incompatible with the
 * engine they are attached to. Generation therefore validates and normalises
 * each row, skipping anything that could produce an unplayable round instead
 * of failing the whole session.
 */

export type BankQuestion = {
  id: string;
  prompt: string;
  passage?: unknown;
  image?: unknown;
  choices?: unknown;
  buckets?: unknown;
  ordered?: unknown;
  answer?: unknown;
  pairId?: unknown;
  explanation?: unknown;
};

const MAX_MEMORY_PAIRS = 6;

/** MySQL JSON columns arrive as parsed values, but strings are tolerated. */
function parseJsonValue(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  try {
    return JSON.parse(trimmed);
  } catch {
    return value;
  }
}

function text(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

/** Reads a JSON string array, dropping blanks and duplicates. */
export function bankStringArray(value: unknown): string[] {
  const parsed = parseJsonValue(value);
  if (!Array.isArray(parsed)) return [];
  const values = parsed
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter((entry) => entry.length > 0);
  return [...new Set(values)];
}

/** Reads a JSON string or string array answer. */
export function bankAnswer(value: unknown): string | string[] | null {
  const parsed = parseJsonValue(value);
  if (typeof parsed === "string") {
    const trimmed = parsed.trim();
    return trimmed ? trimmed : null;
  }
  if (Array.isArray(parsed)) {
    const values = parsed
      .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
      .filter((entry) => entry.length > 0);
    return values.length ? values : null;
  }
  return null;
}

function explanationOf(question: BankQuestion): string {
  return text(question.explanation) ?? "Think about the clue and try again.";
}

function promptOf(question: BankQuestion): string | null {
  return text(question.prompt) ?? null;
}

function withChoices(
  answer: string,
  choices: string[],
  random: RandomFn,
): string[] | undefined {
  if (choices.length === 0) return undefined;
  return shuffled([...new Set([answer, ...choices])], random);
}

/** Single-answer engines: maths, words, science, patterns, coding, quizzes. */
function choiceItem(question: BankQuestion, random: RandomFn): GeneratedItem | null {
  const prompt = promptOf(question);
  const answer = bankAnswer(question.answer);
  if (!prompt || typeof answer !== "string") return null;

  const passage = text(question.passage);
  const image = text(question.image);
  const choices = withChoices(answer, bankStringArray(question.choices), random);
  return {
    itemId: question.id,
    prompt,
    answer,
    explanation: explanationOf(question),
    ...(passage ? { passage } : {}),
    ...(image ? { image } : {}),
    ...(choices ? { choices } : {}),
  };
}

/** Ordering engines always play the answer sequence as their token bank. */
function orderingItem(question: BankQuestion, random: RandomFn): GeneratedItem | null {
  const prompt = promptOf(question);
  const answer = bankAnswer(question.answer);
  if (!prompt || !Array.isArray(answer) || answer.length < 2) return null;

  return {
    itemId: question.id,
    prompt,
    choices: shuffled(answer, random),
    answer: [...answer],
    ordered: true,
    explanation: explanationOf(question),
    ...(text(question.passage) ? { passage: text(question.passage) } : {}),
  };
}

/** Sorting engines need at least two buckets and the answer bucket present. */
function sortingItem(question: BankQuestion, random: RandomFn): GeneratedItem | null {
  const prompt = promptOf(question);
  const answer = bankAnswer(question.answer);
  if (!prompt || typeof answer !== "string") return null;

  const buckets = bankStringArray(question.buckets);
  if (buckets.length < 2) return null;
  if (!buckets.includes(answer)) buckets.push(answer);

  return {
    itemId: question.id,
    prompt,
    answer,
    buckets: shuffled([...new Set(buckets)], random),
    ordered: question.ordered === true,
    explanation: explanationOf(question),
    ...(text(question.passage) ? { passage: text(question.passage) } : {}),
  };
}

type MemoryPair = { pairId: string; image: string; rows: BankQuestion[] };

function memoryItems(questions: BankQuestion[], count: number, random: RandomFn): GeneratedItem[] {
  const pairs = new Map<string, MemoryPair>();
  for (const question of questions) {
    const pairId = text(question.pairId);
    const image = text(question.image);
    if (!pairId || !image) continue;
    const current = pairs.get(pairId);
    if (current) {
      if (current.image !== image) continue;
      current.rows.push(question);
    } else {
      pairs.set(pairId, { pairId, image, rows: [question] });
    }
  }

  const complete = shuffled(
    [...pairs.values()].filter((pair) => pair.rows.length === 2),
    random,
  ).slice(0, Math.min(count, MAX_MEMORY_PAIRS));

  const items: GeneratedItem[] = [];
  for (const pair of complete) {
    const [first, second] = pair.rows;
    if (!first || !second) continue;
    const ids = [first.id, second.id];
    for (const row of [first, second]) {
      items.push({
        itemId: row.id,
        prompt: text(row.prompt) ?? "Find the matching pair",
        image: pair.image,
        answer: [...ids],
        pairId: pair.pairId,
        explanation: explanationOf(row),
      });
    }
  }
  return shuffled(items, random);
}

/**
 * Builds a playable payload from developer questions, or null when no row is
 * usable for the engine. Callers then fall back to generated content so one
 * malformed bank cannot break a game.
 */
export function generateBankPayload(
  engine: GameEngine,
  questions: readonly BankQuestion[],
  count: number,
  random: RandomFn = Math.random,
): GeneratedItem[] | null {
  if (questions.length === 0) return null;

  if (engine === "memory-cards") {
    const items = memoryItems([...questions], count, random);
    return items.length ? items : null;
  }

  const build =
    engine === "ordering" ? orderingItem : engine === "sorting" ? sortingItem : choiceItem;
  const items = questions
    .map((question) => build(question, random))
    .filter((item): item is GeneratedItem => item !== null);

  if (items.length === 0) return null;
  return shuffled(items, random).slice(0, Math.max(1, count));
}
