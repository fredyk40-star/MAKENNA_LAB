import "server-only";

import { and, eq } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { gameScores, gameSessions, games } from "@/lib/db/schema";
import { assertPermission, assertVisible } from "@/lib/student/access";
import type { GameResultDto, GameSessionDto, StudentIdentity } from "@/lib/student/dto";
import type {
  GameSessionStartInput,
  GameSessionSubmitInput as ValidatedSubmit,
} from "@/lib/validation/assessment";
import {
  awardReward,
  evaluateBadges,
  evaluateDailyChallenges,
  touchStreak,
  unlockLegacyAchievement,
} from "@/services/rewards";

/**
 * Phase 11 modular game engine. Answers and scoring data stay in the database;
 * the browser receives only the playable prompt and choices.
 */

type Engine =
  | "maths-challenge"
  | "word-matching"
  | "memory-cards"
  | "science-challenge"
  | "pattern-recognition"
  | "coding-logic";

type GeneratedItem = {
  itemId: string;
  prompt: string;
  choices?: string[];
  image?: string;
  answer: string | string[];
  pairId?: string;
  explanation: string;
};

type GamePayload = { engine: Engine; items: GeneratedItem[] };

function engineForGame(gameType: string): Engine {
  switch (gameType) {
    case "maths":
    case "numbers":
      return "maths-challenge";
    case "phonics":
    case "reading":
      return "word-matching";
    case "pictures":
      return "memory-cards";
    case "science":
      return "science-challenge";
    case "critical-thinking":
      return "pattern-recognition";
    case "programming":
      return "coding-logic";
    default:
      return "maths-challenge";
  }
}

function ageBand(ageYears: number): "5-7" | "8-11" | "12-15" {
  if (ageYears <= 7) return "5-7";
  if (ageYears <= 11) return "8-11";
  return "12-15";
}

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function normalise(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.,!?;:'"]/g, "");
}

function mathsItems(count: number, band: "5-7" | "8-11" | "12-15"): GeneratedItem[] {
  return Array.from({ length: count }, (_, index) => {
    const a = 1 + Math.floor(Math.random() * (band === "5-7" ? 9 : 19));
    const b = 1 + Math.floor(Math.random() * (band === "5-7" ? 9 : 12));
    let prompt: string;
    let answer: number;
    let explanation: string;
    if (band === "12-15" && index % 3 === 2) {
      const x = 2 + Math.floor(Math.random() * 8);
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

const WORD_PAIRS: Record<string, Array<[string, string]>> = {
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

function wordItems(count: number, band: "5-7" | "8-11" | "12-15"): GeneratedItem[] {
  const pool = shuffled(WORD_PAIRS[band]).slice(0, Math.min(count, WORD_PAIRS[band].length));
  const choices = shuffled(pool.map((pair) => pair[1]!));
  return pool.map((pair, index) => ({
    itemId: `w${index + 1}`,
    prompt: pair[0]!,
    choices,
    answer: pair[1]!,
    explanation: `${pair[0]} means ${pair[1]}.`,
  }));
}

const CARD_IMAGES = ["🌞", "🌈", "⭐", "🍎", "🐻", "🚀", "🎈", "🌊", "🐝", "📚", "🎵", "🧩"];

function memoryItems(count: number): GeneratedItem[] {
  const pairs = shuffled(CARD_IMAGES).slice(0, Math.min(count, CARD_IMAGES.length));
  const items: GeneratedItem[] = [];
  pairs.forEach((image, index) => {
    const pairId = `pair${index + 1}`;
    items.push(
      { itemId: `c${index * 2 + 1}`, prompt: "Find the matching pair", image, answer: [`c${index * 2 + 1}`, `c${index * 2 + 2}`], pairId, explanation: `${image} matches itself.` },
      { itemId: `c${index * 2 + 2}`, prompt: "Find the matching pair", image, answer: [`c${index * 2 + 1}`, `c${index * 2 + 2}`], pairId, explanation: `${image} matches itself.` },
    );
  });
  return shuffled(items);
}

const SCIENCE_QUESTIONS: Record<string, Array<[string, string, string]>> = {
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

function scienceItems(count: number, band: "5-7" | "8-11" | "12-15"): GeneratedItem[] {
  const pool = shuffled(SCIENCE_QUESTIONS[band]).slice(0, Math.min(count, SCIENCE_QUESTIONS[band].length));
  return pool.map((entry, index) => ({
    itemId: `s${index + 1}`,
    prompt: entry[0]!,
    answer: entry[1]!,
    explanation: entry[2]!,
  }));
}

function patternItems(count: number, band: "5-7" | "8-11" | "12-15"): GeneratedItem[] {
  return Array.from({ length: count }, (_, index) => {
    const start = 1 + Math.floor(Math.random() * 9);
    const step = band === "5-7" ? 2 : 2 + Math.floor(Math.random() * 5);
    const sequence = Array.from({ length: 4 }, (_, position) => start + position * step);
    return {
      itemId: `p${index + 1}`,
      prompt: `${sequence.join(", ")}, ?`,
      answer: String(start + 4 * step),
      explanation: `Each number increases by ${step}.`,
    };
  });
}

function codingItems(count: number, band: "5-7" | "8-11" | "12-15"): GeneratedItem[] {
  const pool: Array<[string, string, string]> = [
    ["If x = 4, what is x + 3?", "7", "Add 3 to the value of x."],
    ["A loop repeats its steps. How many times does 3 steps repeat in 2 loops?", "6", "3 steps × 2 loops = 6 steps."],
    ["What does true AND false equal?", "false", "AND is only true when both values are true."],
    ["If a = 2 and b = 5, what is a × b?", "10", "Multiply the two values."],
    ["Which value makes `x > 10` true?", "11", "11 is greater than 10."],
    ["What is the result of 8 ÷ 2?", "4", "Divide 8 into 2 equal groups."],
  ];
  const selected = shuffled(pool).slice(0, Math.min(count, pool.length));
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

function generatePayload(engine: Engine, count: number, band: "5-7" | "8-11" | "12-15"): GamePayload {
  const capped = band === "5-7" ? Math.min(count, 4) : Math.min(count, 8);
  switch (engine) {
    case "word-matching":
      return { engine, items: wordItems(capped, band) };
    case "memory-cards":
      return { engine, items: memoryItems(Math.min(capped, 6)) };
    case "science-challenge":
      return { engine, items: scienceItems(capped, band) };
    case "pattern-recognition":
      return { engine, items: patternItems(capped, band) };
    case "coding-logic":
      return { engine, items: codingItems(capped, band) };
    default:
      return { engine, items: mathsItems(capped, band) };
  }
}

function parsePayload(value: unknown): GamePayload | null {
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

async function gameById(gameId: string) {
  const [game] = await db.select().from(games).where(eq(games.id, gameId)).limit(1);
  return game ?? null;
}

/** Creates a server-authored game session; answers never leave the server. */
export async function startGameSession(
  identity: StudentIdentity,
  gameId: string,
  input: GameSessionStartInput,
): Promise<GameSessionDto> {
  assertPermission(identity, "gamesEnabled");
  const game = await gameById(gameId);
  if (!game || !game.isActive) throw new AuthError("not_found", "Game not found.");
  assertVisible(identity, game.minAge, game.maxAge);

  const [existing] = await db
    .select({ id: gameSessions.id })
    .from(gameSessions)
    .where(
      and(
        eq(gameSessions.childId, identity.id),
        eq(gameSessions.gameId, gameId),
        eq(gameSessions.clientSessionId, input.clientSessionId),
      ),
    )
    .limit(1);
  if (existing) return buildSessionDto(existing.id, ageBand(identity.ageYears));

  const band = ageBand(identity.ageYears);
  const engine = engineForGame(game.gameType);
  const count = 6;
  const payload = generatePayload(engine, count, band);
  const [session] = await db
    .insert(gameSessions)
    .values({
      gameId,
      childId: identity.id,
      clientSessionId: input.clientSessionId,
      payload,
      totalCount: engine === "memory-cards" ? payload.items.filter((item) => item.pairId).length / 2 : payload.items.length,
    })
    .$returningId();

  return buildSessionDto(session.id, band);
}

async function buildSessionDto(sessionId: string, band: "5-7" | "8-11" | "12-15"): Promise<GameSessionDto> {
  const [session] = await db.select().from(gameSessions).where(eq(gameSessions.id, sessionId)).limit(1);
  const game = session ? await gameById(session.gameId) : null;
  const payload = session ? parsePayload(session.payload) : null;
  if (!session || !game || !payload) throw new AuthError("not_found", "Game session not found.");

  return {
    sessionId: session.id,
    gameId: game.id,
    code: game.code,
    title: game.title,
    engine: payload.engine,
    ageBand: band,
    timeLimitSeconds: 120,
    items: payload.items.map((item) => ({
      itemId: item.itemId,
      prompt: item.prompt,
      choices: item.choices ? shuffled(item.choices) : undefined,
      image: item.image,
    })),
    startedAt: session.createdAt.toISOString(),
  };
}

function gradeItem(item: GeneratedItem, response: string | string[] | undefined): { isCorrect: boolean; explanation: string } {
  if (Array.isArray(item.answer)) {
    const submitted = Array.isArray(response) ? response.map(String) : [];
    const isCorrect =
      submitted.length === item.answer.length &&
      submitted.every((value) => item.answer.includes(value));
    return { isCorrect, explanation: item.explanation };
  }
  const value = Array.isArray(response) ? response[0] : response;
  return { isCorrect: normalise(value ?? "") === normalise(item.answer), explanation: item.explanation };
}

/** Grades a game session on the server and issues rewards through the ledger. */
export async function submitGameSession(
  identity: StudentIdentity,
  input: ValidatedSubmit,
): Promise<GameResultDto> {
  assertPermission(identity, "gamesEnabled");
  const [session] = await db.select().from(gameSessions).where(eq(gameSessions.id, input.sessionId)).limit(1);
  if (!session || session.childId !== identity.id) throw new AuthError("not_found", "Game session not found.");
  const game = await gameById(session.gameId);
  const payload = parsePayload(session.payload);
  if (!game || !payload) throw new AuthError("not_found", "Game not found.");

  const resultData = (session.resultData as Record<string, unknown> | null) ?? null;
  if (session.status === "completed" && resultData && Array.isArray(resultData.details)) {
    return {
      ...(resultData as unknown as GameResultDto),
      xpAwarded: 0,
      starsAwarded: 0,
      duplicate: true,
    };
  }

  const answerMap = new Map(input.answers.map((answer) => [answer.itemId, answer.response]));
  const knownIds = new Set(payload.items.map((item) => item.itemId));
  for (const itemId of answerMap.keys()) {
    if (!knownIds.has(itemId)) throw new AuthError("invalid_input", "That game card is not part of this round.");
  }

  const graded = payload.items.map((item) => ({ item, ...gradeItem(item, answerMap.get(item.itemId)) }));
  const correctCount = graded.filter((entry) => entry.isCorrect).length;
  const totalCount = graded.length || 1;
  const score = Math.round((correctCount / totalCount) * 100);
  const durationSeconds = input.durationSeconds ?? 0;

  const [scoreRow] = await db
    .insert(gameScores)
    .values({ gameId: game.id, childId: identity.id, score, xpAwarded: 0 })
    .$returningId();

  let xpAwarded = 0;
  let starsAwarded = 0;
  if (score >= 60) {
    const reward = await awardReward({
      childId: identity.id,
      actionKey: "game_session",
      referenceType: "game_session",
      referenceId: session.id,
      referenceKey: `game:${identity.id}:${session.id}`,
      xp: game.rewardXp,
      reason: "game_session",
      enforceDailyCap: false,
    });
    xpAwarded = reward.xpAwarded;
    if (score === 100) {
      const star = await awardReward({
        childId: identity.id,
        actionKey: "game_perfect",
        referenceType: "game_perfect",
        referenceId: session.id,
        referenceKey: `game-perfect:${identity.id}:${session.id}`,
        xp: 0,
        stars: 1,
        reason: "game_perfect",
        enforceDailyCap: false,
      });
      starsAwarded = star.starsAwarded;
    }
  }

  await unlockLegacyAchievement(identity.id, "first-steps");
  await unlockLegacyAchievement(identity.id, "game-starter");
  await touchStreak(identity.id);
  await evaluateDailyChallenges(identity, "game");
  await evaluateBadges(identity.id, identity.ageYears);

  const result: GameResultDto = {
    sessionId: session.id,
    gameId: game.id,
    score,
    correctCount,
    totalCount: graded.length,
    xpAwarded,
    starsAwarded,
    duplicate: false,
    details: graded.map((entry) => ({
      itemId: entry.item.itemId,
      prompt: entry.item.prompt,
      isCorrect: entry.isCorrect,
      correctAnswer: Array.isArray(entry.item.answer) ? entry.item.image ?? entry.item.itemId : entry.item.answer,
      explanation: entry.explanation,
    })),
  };

  await db
    .update(gameScores)
    .set({ xpAwarded })
    .where(eq(gameScores.id, scoreRow.id));

  await db
    .update(gameSessions)
    .set({
      status: "completed",
      score,
      correctCount,
      totalCount: graded.length,
      xpAwarded,
      starsAwarded,
      durationSeconds,
      resultData: result,
      completedAt: new Date(),
    })
    .where(eq(gameSessions.id, session.id));

  return result;
}

export async function getGameSessionResult(childId: string, sessionId: string): Promise<GameResultDto | null> {
  const [session] = await db
    .select()
    .from(gameSessions)
    .where(and(eq(gameSessions.id, sessionId), eq(gameSessions.childId, childId)))
    .limit(1);
  if (!session || session.status !== "completed" || !session.resultData) return null;
  const raw = typeof session.resultData === "string" ? JSON.parse(session.resultData) : session.resultData;
  return raw as GameResultDto;
}

export { engineForGame, ageBand };
