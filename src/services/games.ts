import "server-only";

import { and, asc, eq } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { gameQuestions, gameScores, gameSessions, games } from "@/lib/db/schema";
import {
  engineForGameType,
  resolveGameEngine,
  resolveQuestionCount,
  type GameEngine,
} from "@/lib/games/catalog";
import { ageBand, generatePayload, gradeItem, parsePayload, shuffled } from "@/lib/games/engines";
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
  const engine = resolveGameEngine(game);
  const count = resolveQuestionCount(game);
  const bank = await db
    .select()
    .from(gameQuestions)
    .where(and(eq(gameQuestions.gameId, gameId), eq(gameQuestions.isActive, true)))
    .orderBy(asc(gameQuestions.position), asc(gameQuestions.id));
  const payload = generatePayload({ engine, count, band, gameType: game.gameType, bank });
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
      passage: item.passage,
      buckets: item.buckets,
      ordered: item.ordered,
    })),
    startedAt: session.createdAt.toISOString(),
  };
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
      correctAnswer: Array.isArray(entry.item.answer)
        ? entry.item.ordered
          ? entry.item.answer.join(" → ")
          : entry.item.image ?? entry.item.itemId
        : entry.item.answer,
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

/** Backwards-compatible helper used by scripts and tests. */
export function engineForGame(gameType: string): GameEngine {
  return engineForGameType(gameType);
}

export { ageBand };
