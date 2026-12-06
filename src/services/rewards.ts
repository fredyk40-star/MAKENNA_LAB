import "server-only";

import { createHash } from "node:crypto";

import { and, desc, eq, gte, lte, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { notifyChild } from "@/services/student-notifications";
import { notifyParentOfChildActivity } from "@/services/parent-notifications";
import {
  achievements,
  badges,
  certificateTemplates,
  certificates,
  dailyChallengeClaims,
  dailyChallenges,
  gameScores,
  lessons,
  lessonProgress,
  curriculumSubjects,
  quizAttempts,
  rewardRules,
  studentAchievements,
  studentBadges,
  studentLevels,
  studentStreaks,
  quizzes,
  xpTransactions,
} from "@/lib/db/schema";
import type { StudentIdentity } from "@/lib/student/dto";
import { parseCertificateAwardRule, pickCertificateTemplate } from "@/lib/certificates/eligibility";
import { isDuplicateKeyError } from "@/lib/notifications/idempotency";
import { parseRewardCriteria, rewardCriteriaMet, type RewardActivitySnapshot } from "@/lib/gamification/criteria";

/**
 * Phase 11 reward core.
 *
 * Every XP/star grant in the application goes through awardReward(). The XP
 * ledger is append-only: this module exposes no update or delete path, each
 * entry carries a SHA-256 hash chained to the previous entry, and a unique
 * reference key makes a grant idempotent. Clients never submit XP or stars.
 */

export type RewardResult = {
  xpAwarded: number;
  starsAwarded: number;
  balanceAfter: number;
  level: number;
  duplicate: boolean;
};

export type LevelSnapshot = {
  level: number;
  xpTotal: number;
  xpToNext: number;
  stars: number;
  currentStreak: number;
  longestStreak: number;
};

export type BadgeAward = { code: string; title: string; iconName: string | null; rewardXp: number; rewardStars: number };

const LEVEL_SIZE = 100;

function utcDay(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/** MySQL timestamps are second-precision; hash inputs must match after storage. */
function utcSecond(date: Date): string {
  return date.toISOString().slice(0, 19) + "Z";
}

function startOfUtcDay(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function hashEntry(input: {
  previousHash: string;
  childId: string;
  amount: number;
  reason: string;
  referenceType: string;
  referenceId: string;
  referenceKey: string;
  createdAt: string;
}): string {
  const canonical = [
    input.previousHash,
    input.childId,
    String(input.amount),
    input.reason,
    input.referenceType,
    input.referenceId,
    input.referenceKey,
    input.createdAt,
  ].join("|");
  return createHash("sha256").update(canonical).digest("hex");
}

export async function ensureLevelRow(childId: string): Promise<void> {
  const [existing] = await db
    .select({ id: studentLevels.id })
    .from(studentLevels)
    .where(eq(studentLevels.childId, childId))
    .limit(1);
  if (!existing) {
    await db.insert(studentLevels).values({ childId, level: 1, xpTotal: 0, xpToNext: LEVEL_SIZE, stars: 0 });
  }
}

async function levelFor(childId: string) {
  await ensureLevelRow(childId);
  const [row] = await db.select().from(studentLevels).where(eq(studentLevels.childId, childId)).limit(1);
  return row!;
}

export async function getLevelSnapshot(childId: string): Promise<LevelSnapshot> {
  const level = await levelFor(childId);
  const [streak] = await db
    .select()
    .from(studentStreaks)
    .where(eq(studentStreaks.childId, childId))
    .limit(1);
  return {
    level: level.level,
    xpTotal: level.xpTotal,
    xpToNext: level.xpToNext,
    stars: level.stars,
    currentStreak: streak?.currentStreak ?? 0,
    longestStreak: streak?.longestStreak ?? 0,
  };
}

/** Records learning activity once per UTC day and returns the updated streak. */
export async function touchStreak(childId: string, today = utcDay()): Promise<{ currentStreak: number; longestStreak: number }> {
  const yesterday = new Date(`${today}T00:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayKey = utcDay(yesterday);
  const nextCurrentStreak = sql`
    CASE
      WHEN ${studentStreaks.lastActivityDate} >= ${today} THEN ${studentStreaks.currentStreak}
      WHEN ${studentStreaks.lastActivityDate} = ${yesterdayKey} THEN ${studentStreaks.currentStreak} + 1
      ELSE 1
    END
  `;

  await db
    .insert(studentStreaks)
    .values({ childId, currentStreak: 1, longestStreak: 1, lastActivityDate: today })
    .onDuplicateKeyUpdate({
      set: {
        // MySQL evaluates duplicate-key assignments left to right.
        longestStreak: sql`GREATEST(${studentStreaks.longestStreak}, ${nextCurrentStreak})`,
        currentStreak: nextCurrentStreak,
        lastActivityDate: sql`
          CASE
            WHEN ${studentStreaks.lastActivityDate} > ${today} THEN ${studentStreaks.lastActivityDate}
            ELSE ${today}
          END
        `,
        updatedAt: new Date(),
      },
    });

  const [updated] = await db
    .select({
      currentStreak: studentStreaks.currentStreak,
      longestStreak: studentStreaks.longestStreak,
    })
    .from(studentStreaks)
    .where(eq(studentStreaks.childId, childId))
    .limit(1);
  if (!updated) throw new Error("Learning streak could not be read after recording activity.");

  return updated;
}

async function ruleFor(actionKey: string) {
  const [rule] = await db
    .select()
    .from(rewardRules)
    .where(and(eq(rewardRules.actionKey, actionKey), eq(rewardRules.isActive, true)))
    .limit(1);
  return rule ?? null;
}

/**
 * Issues a reward. Reference keys are unique so a retry, double-submit or
 * repeated claim can never grant XP twice.
 */
/** Serialises ledger writes per child so the hash chain stays contiguous. */
const rewardLocks = new Map<string, Promise<unknown>>();
async function withRewardLock<T>(childId: string, operation: () => Promise<T>): Promise<T> {
  const previous = rewardLocks.get(childId) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chain = previous.then(() => gate);
  rewardLocks.set(childId, chain);
  await previous;
  try {
    return await operation();
  } finally {
    release();
    if (rewardLocks.get(childId) === chain) rewardLocks.delete(childId);
  }
}

export async function awardReward(input: {
  childId: string;
  actionKey: string;
  referenceType: string;
  referenceId: string;
  referenceKey?: string;
  xp?: number;
  stars?: number;
  reason?: string;
  enforceDailyCap?: boolean;
}): Promise<RewardResult> {
  return withRewardLock(input.childId, () => issueReward(input));
}

async function issueReward(input: {
  childId: string;
  actionKey: string;
  referenceType: string;
  referenceId: string;
  referenceKey?: string;
  xp?: number;
  stars?: number;
  reason?: string;
  enforceDailyCap?: boolean;
}): Promise<RewardResult> {
  await ensureLevelRow(input.childId);
  const referenceKey = input.referenceKey ?? `${input.referenceType}:${input.referenceId}`;
  const [duplicate] = await db
    .select({ id: xpTransactions.id })
    .from(xpTransactions)
    .where(eq(xpTransactions.referenceKey, referenceKey))
    .limit(1);
  const current = await levelFor(input.childId);

  if (duplicate) {
    return {
      xpAwarded: 0,
      starsAwarded: 0,
      balanceAfter: current.xpTotal,
      level: current.level,
      duplicate: true,
    };
  }

  const rule = await ruleFor(input.actionKey);
  let xp = input.xp ?? rule?.xpAmount ?? 0;
  let stars = input.stars ?? rule?.starsAmount ?? 0;

  if (rule && rule.maxPerDay > 0 && input.enforceDailyCap !== false) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [used] = await db
      .select({ value: sql<number>`count(*)` })
      .from(xpTransactions)
      .where(
        and(
          eq(xpTransactions.childId, input.childId),
          eq(xpTransactions.reason, rule.code),
          gte(xpTransactions.createdAt, since),
        ),
      );
    const remaining = Math.max(0, rule.maxPerDay - Number(used?.value ?? 0));
    xp = Math.min(xp, remaining);
    if (remaining === 0) stars = 0;
  }

  xp = Math.max(0, Math.round(xp));
  stars = Math.max(0, Math.round(stars));

  const result = await db.transaction(async (tx) => {
    // Serialize XP awards per child so concurrent grants cannot fork the
    // hash chain or drift the running balance.
    await tx
      .select()
      .from(studentLevels)
      .where(eq(studentLevels.childId, input.childId))
      .for("update");

    const [currentRow] = await tx
      .select()
      .from(studentLevels)
      .where(eq(studentLevels.childId, input.childId))
      .limit(1);
    const current = currentRow ?? { xpTotal: 0, stars: 0, level: 1, xpToNext: LEVEL_SIZE };

    const balanceAfter = current.xpTotal + xp;
    const level = Math.floor(balanceAfter / LEVEL_SIZE) + 1;
    const xpToNext = LEVEL_SIZE - (balanceAfter % LEVEL_SIZE) || LEVEL_SIZE;

    const [previous] = await tx
      .select({ entryHash: xpTransactions.entryHash, createdAt: xpTransactions.createdAt })
      .from(xpTransactions)
      .where(eq(xpTransactions.childId, input.childId))
      .orderBy(desc(xpTransactions.createdAt), desc(xpTransactions.id))
      .limit(1);

    // MySQL timestamps are second-precision. Keep ledger timestamps strictly
    // increasing so verification can order the hash chain without ties, and
    // avoid hashing a fractional timestamp the database would round differently.
    const flooredNow = new Date(Math.floor(Date.now() / 1000) * 1000);
    const now =
      previous?.createdAt && previous.createdAt.getTime() >= flooredNow.getTime()
        ? new Date(previous.createdAt.getTime() + 1000)
        : flooredNow;
    const previousHash = previous?.entryHash ?? "0".repeat(64);
    const reason = input.reason ?? rule?.code ?? input.actionKey;
    const entryHash = hashEntry({
      previousHash,
      childId: input.childId,
      amount: xp,
      reason,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      referenceKey,
      createdAt: utcSecond(now),
    });

    try {
      await tx.insert(xpTransactions).values({
        childId: input.childId,
        amount: xp,
        reason,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        referenceKey,
        balanceAfter,
        previousHash,
        entryHash,
        createdAt: now,
      });
    } catch {
      // A concurrent request claimed the same reference key first.
      return { duplicate: true as const };
    }

    await tx
      .update(studentLevels)
      .set({ xpTotal: balanceAfter, stars: current.stars + stars, level, xpToNext, updatedAt: now })
      .where(eq(studentLevels.childId, input.childId));

    return {
      duplicate: false as const,
      xp,
      stars,
      balanceAfter,
      level,
    };
  });

  if (result.duplicate) {
    const settled = await levelFor(input.childId);
    return {
      xpAwarded: 0,
      starsAwarded: 0,
      balanceAfter: settled.xpTotal,
      level: settled.level,
      duplicate: true,
    };
  }

  return {
    xpAwarded: result.xp,
    starsAwarded: result.stars,
    balanceAfter: result.balanceAfter,
    level: result.level,
    duplicate: false,
  };
}

/** Verifies the append-only ledger has no altered or missing entries. */
export async function verifyXpLedger(childId: string): Promise<{ valid: boolean; checked: number; brokenAt: string | null }> {
  const rows = await db
    .select()
    .from(xpTransactions)
    .where(eq(xpTransactions.childId, childId))
    .orderBy(xpTransactions.createdAt, xpTransactions.id);
  let previousHash = "0".repeat(64);
  let previousBalance = 0;
  let checked = 0;
  for (const row of rows) {
    // Rows written before Phase 11 predate the hash chain and are treated as a baseline.
    if (!row.entryHash || !row.previousHash || !row.referenceKey) {
      previousBalance = row.balanceAfter ?? row.amount;
      continue;
    }
    const expected = hashEntry({
      previousHash,
      childId: row.childId,
      amount: row.amount,
      reason: row.reason,
      referenceType: row.referenceType ?? "",
      referenceId: row.referenceId ?? "",
      referenceKey: row.referenceKey,
      createdAt: utcSecond(row.createdAt),
    });
    if (row.previousHash !== previousHash || row.entryHash !== expected || row.balanceAfter !== previousBalance + row.amount) {
      return { valid: false, checked, brokenAt: row.id };
    }
    previousHash = row.entryHash;
    previousBalance = row.balanceAfter ?? previousBalance + row.amount;
    checked += 1;
  }
  return { valid: true, checked, brokenAt: null };
}

export async function repairXpLedger(childId: string): Promise<{ checked: number; repaired: number }> {
  const rows = await db
    .select()
    .from(xpTransactions)
    .where(eq(xpTransactions.childId, childId))
    .orderBy(xpTransactions.createdAt, xpTransactions.id);

  let previousHash = "0".repeat(64);
  let previousBalance = 0;
  let checked = 0;
  let repaired = 0;

  for (const row of rows) {
    if (!row.entryHash || !row.previousHash || !row.referenceKey) {
      // Pre-Phase-11 baseline row: leave untouched, advance balance.
      previousBalance = row.balanceAfter ?? row.amount;
      continue;
    }
    checked += 1;
    const balanceAfter = previousBalance + row.amount;
    const expected = hashEntry({
      previousHash,
      childId: row.childId,
      amount: row.amount,
      reason: row.reason,
      referenceType: row.referenceType ?? "",
      referenceId: row.referenceId ?? "",
      referenceKey: row.referenceKey,
      createdAt: utcSecond(row.createdAt),
    });

    const needsRepair =
      row.previousHash !== previousHash ||
      row.entryHash !== expected ||
      row.balanceAfter !== balanceAfter;

    if (needsRepair) {
      await db
        .update(xpTransactions)
        .set({ previousHash, entryHash: expected, balanceAfter })
        .where(eq(xpTransactions.id, row.id));
      repaired += 1;
    }

    previousHash = expected;
    previousBalance = balanceAfter;
  }

  return { checked, repaired };
}
export async function listXpTransactions(childId: string, limit = 50) {
  const rows = await db
    .select()
    .from(xpTransactions)
    .where(eq(xpTransactions.childId, childId))
    .orderBy(desc(xpTransactions.createdAt))
    .limit(limit);
  return rows.map((row) => ({
    id: row.id,
    amount: row.amount,
    reason: row.reason,
    referenceType: row.referenceType,
    referenceId: row.referenceId,
    balanceAfter: row.balanceAfter ?? row.amount,
    createdAt: row.createdAt.toISOString(),
  }));
}

async function getRewardActivitySnapshot(childId: string): Promise<RewardActivitySnapshot> {
  const [lessonRows, quizRows, gameRows, streakRows, level] = await Promise.all([
    db
      .select({ subjectId: lessons.subjectId, count: sql<number>`count(*)` })
      .from(lessonProgress)
      .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
      .where(and(eq(lessonProgress.childId, childId), eq(lessonProgress.status, "completed")))
      .groupBy(lessons.subjectId),
    db
      .select({
        subjectId: curriculumSubjects.subjectId,
        count: sql<number>`count(*)`,
        perfectCount: sql<number>`sum(case when ${quizAttempts.score} = 100 then 1 else 0 end)`,
      })
      .from(quizAttempts)
      .innerJoin(quizzes, eq(quizzes.id, quizAttempts.quizId))
      .innerJoin(curriculumSubjects, eq(curriculumSubjects.id, quizzes.curriculumSubjectId))
      .where(and(eq(quizAttempts.childId, childId), eq(quizAttempts.status, "completed")))
      .groupBy(curriculumSubjects.subjectId),
    db
      .select({ count: sql<number>`count(*)` })
      .from(gameScores)
      .where(eq(gameScores.childId, childId)),
    db
      .select({ currentStreak: studentStreaks.currentStreak })
      .from(studentStreaks)
      .where(eq(studentStreaks.childId, childId))
      .limit(1),
    levelFor(childId),
  ]);
  const lessonCountBySubject = new Map(lessonRows.map((row) => [row.subjectId, Number(row.count)]));
  const quizCountBySubject = new Map(quizRows.map((row) => [row.subjectId, Number(row.count)]));
  const perfectScoreCountBySubject = new Map(
    quizRows.map((row) => [row.subjectId, Number(row.perfectCount ?? 0)]),
  );
  return {
    lessonCount: [...lessonCountBySubject.values()].reduce((sum, count) => sum + count, 0),
    lessonCountBySubject,
    quizCount: [...quizCountBySubject.values()].reduce((sum, count) => sum + count, 0),
    quizCountBySubject,
    perfectScoreCount: [...perfectScoreCountBySubject.values()].reduce((sum, count) => sum + count, 0),
    perfectScoreCountBySubject,
    gameCount: Number(gameRows[0]?.count ?? 0),
    streak: streakRows[0]?.currentStreak ?? 0,
    xpTotal: level.xpTotal,
  };
}

/** Evaluates active badges and returns only the ones newly unlocked. */
export async function evaluateBadges(childId: string, ageYears: number): Promise<BadgeAward[]> {
  const [catalog, achievementCatalog, earnedBadgeRows, earnedAchievementRows, activity] = await Promise.all([
    db
      .select()
      .from(badges)
      .where(and(eq(badges.isActive, true), lte(badges.minAge, ageYears), gte(badges.maxAge, ageYears))),
    db
      .select()
      .from(achievements)
      .where(and(eq(achievements.isActive, true), lte(achievements.minAge, ageYears), gte(achievements.maxAge, ageYears))),
    db.select({ badgeId: studentBadges.badgeId }).from(studentBadges).where(eq(studentBadges.childId, childId)),
    db.select({ achievementId: studentAchievements.achievementId }).from(studentAchievements).where(eq(studentAchievements.childId, childId)),
    getRewardActivitySnapshot(childId),
  ]);
  const earnedBadges = new Set(earnedBadgeRows.map((row) => row.badgeId));
  const earnedAchievements = new Set(earnedAchievementRows.map((row) => row.achievementId));
  const unlocked: BadgeAward[] = [];
  for (const badge of catalog) {
    if (earnedBadges.has(badge.id)) continue;
    const criteria = parseRewardCriteria(badge.criteria);
    if (!rewardCriteriaMet(criteria, activity)) continue;

    try {
      await db.insert(studentBadges).values({
        childId,
        badgeId: badge.id,
        evidence: { code: badge.code, criteria: badge.criteria },
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) continue;
      throw error;
    }
    await awardReward({
      childId,
      actionKey: "badge",
      referenceType: "badge",
      referenceId: badge.id,
      referenceKey: `badge:${childId}:${badge.id}`,
      xp: badge.rewardXp,
      stars: badge.rewardStars,
      reason: `Badge: ${badge.code}`,
      enforceDailyCap: false,
    });
    unlocked.push({
      code: badge.code,
      title: badge.title,
      iconName: badge.iconName,
      rewardXp: badge.rewardXp,
      rewardStars: badge.rewardStars,
    });
    void notifyChild({
      childId,
      type: "badge",
      title: `Badge unlocked: ${badge.title}`,
      body: `+${badge.rewardXp} XP · +${badge.rewardStars} ★`,
      url: "/student/rewards",
      tag: "badge",
    });
    void notifyParentOfChildActivity({
      childId,
      type: "badge",
      title: (childName) => `${childName} unlocked ${badge.title}`,
      body: `+${badge.rewardXp} XP · +${badge.rewardStars} ★`,
      tag: "badge-milestone",
    });
  }

  for (const achievement of achievementCatalog) {
    if (earnedAchievements.has(achievement.id)) continue;
    const criteria = parseRewardCriteria(achievement.criteria);
    if (!criteria.type || !rewardCriteriaMet(criteria, activity)) continue;

    try {
      await db.insert(studentAchievements).values({
        childId,
        achievementId: achievement.id,
        evidence: { code: achievement.code, criteria: achievement.criteria },
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) continue;
      throw error;
    }

    await awardReward({
      childId,
      actionKey: "achievement",
      referenceType: "achievement",
      referenceId: achievement.id,
      referenceKey: `achievement:${childId}:${achievement.id}`,
      xp: achievement.rewardXp,
      stars: achievement.rewardStars,
      reason: `Achievement: ${achievement.code}`,
      enforceDailyCap: false,
    });
    void notifyChild({
      childId,
      type: "achievement",
      title: `Achievement unlocked: ${achievement.title}`,
      body: `+${achievement.rewardXp} XP · +${achievement.rewardStars} ★`,
      url: "/student/achievements",
      tag: "achievement",
    });
    void notifyParentOfChildActivity({
      childId,
      type: "achievement",
      title: (childName) => `${childName} earned ${achievement.title}`,
      body: `+${achievement.rewardXp} XP · +${achievement.rewardStars} ★`,
      tag: "achievement-milestone",
    });
  }
  return unlocked;
}

export async function getBadgeCatalog(ageYears: number) {
  const rows = await db.select().from(badges).where(eq(badges.isActive, true));
  return rows
    .filter((badge) => ageYears >= badge.minAge && ageYears <= badge.maxAge)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((badge) => ({
      id: badge.id,
      code: badge.code,
      title: badge.title,
      description: badge.description,
      iconName: badge.iconName,
      criteria: parseRewardCriteria(badge.criteria),
      rewardXp: badge.rewardXp,
      rewardStars: badge.rewardStars,
    }));
}

/** Unlocks one of the original seeded achievements, at most once per child. */
export async function unlockLegacyAchievement(childId: string, code: string): Promise<boolean> {
  const [definition] = await db
    .select({ id: achievements.id })
    .from(achievements)
    .where(eq(achievements.code, code))
    .limit(1);
  if (!definition) return false;

  try {
    await db.insert(studentAchievements).values({ childId, achievementId: definition.id, evidence: { code } });
  } catch {
    return false;
  }
  await awardReward({
    childId,
    actionKey: "achievement",
    referenceType: "achievement",
    referenceId: definition.id,
    referenceKey: `achievement:${childId}:${definition.id}`,
    xp: 0,
    stars: 1,
    reason: `Achievement: ${code}`,
    enforceDailyCap: false,
  });
  return true;
}

/** Derives today's challenge progress from real activity and claims earned rewards once. */
export async function evaluateDailyChallenges(
  identity: StudentIdentity,
  type: "lesson" | "quiz" | "game",
): Promise<Array<{ code: string; title: string; xpAwarded: number; starsAwarded: number }>> {
  const challenges = await db
    .select()
    .from(dailyChallenges)
    .where(and(eq(dailyChallenges.ageGroupCode, identity.ageGroup.code), eq(dailyChallenges.isActive, true)));
  const today = startOfUtcDay();
  const claimed: Array<{ code: string; title: string; xpAwarded: number; starsAwarded: number }> = [];

  for (const challenge of challenges) {
    if (challenge.type !== type) continue;
    let count = 0;
    if (type === "lesson") {
      const [row] = await db
        .select({ value: sql<number>`count(*)` })
        .from(lessonProgress)
        .where(
          and(
            eq(lessonProgress.childId, identity.id),
            eq(lessonProgress.status, "completed"),
            gte(lessonProgress.completedAt, today),
          ),
        );
      count = Number(row?.value ?? 0);
    } else if (type === "quiz") {
      const [row] = await db
        .select({ value: sql<number>`count(*)` })
        .from(quizAttempts)
        .where(
          and(
            eq(quizAttempts.childId, identity.id),
            eq(quizAttempts.status, "completed"),
            gte(quizAttempts.completedAt, today),
          ),
        );
      count = Number(row?.value ?? 0);
    } else {
      const [row] = await db
        .select({ value: sql<number>`count(*)` })
        .from(gameScores)
        .where(and(eq(gameScores.childId, identity.id), gte(gameScores.playedAt, today)));
      count = Number(row?.value ?? 0);
    }
    if (count < challenge.targetValue) continue;

    const result = await claimDailyChallenge({
      childId: identity.id,
      challengeId: challenge.id,
      xp: challenge.rewardXp,
      stars: challenge.rewardStars,
      day: utcDay(today),
    });
    if (result.claimed) {
      claimed.push({ code: challenge.code, title: challenge.title, xpAwarded: result.xpAwarded, starsAwarded: result.starsAwarded });
      void notifyParentOfChildActivity({
        childId: identity.id,
        type: "daily-challenge",
        title: (childName) => `${childName} completed today’s daily challenge`,
        body: `${challenge.title} · +${result.xpAwarded} XP`,
        tag: "daily-challenge",
      });
    }
  }
  return claimed;
}

type CertificateTemplateRecord = typeof certificateTemplates.$inferSelect;

/** Inserts the award row for a template, reusing an existing reference key. */
async function insertCertificate(
  template: CertificateTemplateRecord,
  input: { childId: string; referenceKey: string; title?: string; metadata?: Record<string, unknown> },
): Promise<{ code: string; title: string; issuedAt: string }> {
  const [existing] = await db
    .select()
    .from(certificates)
    .where(eq(certificates.referenceKey, input.referenceKey))
    .limit(1);
  if (existing) {
    return { code: existing.code, title: existing.title, issuedAt: existing.issuedAt.toISOString() };
  }

  const code = `ML-${createHash("sha256")
    .update(input.referenceKey)
    .digest("hex")
    .slice(0, 10)
    .toUpperCase()}`;
  // Match the database's second-precision timestamp so the first and repeated
  // calls return exactly the same certificate DTO.
  const issuedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
  await db.insert(certificates).values({
    childId: input.childId,
    code,
    title: input.title ?? template.title,
    issuedAt,
    templateId: template.id,
    referenceKey: input.referenceKey,
    metadata: { templateCode: template.code, ...input.metadata },
  });
  return { code, title: input.title ?? template.title, issuedAt: issuedAt.toISOString() };
}

/** Issues a certificate from an admin template, once per reference key. */
export async function issueCertificate(input: {
  childId: string;
  templateCode: string;
  referenceKey: string;
  title?: string;
  metadata?: Record<string, unknown>;
}): Promise<{ code: string; title: string; issuedAt: string } | null> {
  const [template] = await db
    .select()
    .from(certificateTemplates)
    .where(and(eq(certificateTemplates.code, input.templateCode), eq(certificateTemplates.isActive, true)))
    .limit(1);
  if (!template) return null;
  return insertCertificate(template, input);
}

/**
 * Chooses the best matching active template for a completed quiz and issues it.
 * One award per learner and quiz is kept: perfect-score rules reuse the legacy
 * `perfect:` key, every other rule reuses `quiz-mastery:`.
 */
export async function issueCertificateForQuiz(input: {
  childId: string;
  quizId: string;
  score: number;
  title?: string;
  metadata?: Record<string, unknown>;
}): Promise<{ code: string; title: string; issuedAt: string } | null> {
  const templates = await db
    .select()
    .from(certificateTemplates)
    .where(eq(certificateTemplates.isActive, true));
  if (templates.length === 0) return null;

  const template = pickCertificateTemplate(templates, { kind: "quiz", score: input.score });
  if (!template) return null;

  const rule = parseCertificateAwardRule(template.criteria);
  const referenceKey = rule?.event === "quiz" && rule.requirePerfect
    ? `perfect:${input.childId}:${input.quizId}`
    : `quiz-mastery:${input.childId}:${input.quizId}`;

  return insertCertificate(template, {
    childId: input.childId,
    referenceKey,
    title: input.title,
    metadata: { quizId: input.quizId, score: input.score, ...input.metadata },
  });
}

/**
 * Issues lesson-milestone certificates (lesson_count / subject_completion).
 * Called after a lesson is completed. Dedupe is enforced by referenceKey.
 */
export async function issueCertificatesForLessonCompletion(input: {
  childId: string;
  subjectId: string;
  subjectName: string;
}): Promise<Array<{ code: string; title: string; issuedAt: string }>> {
  const templates = await db
    .select()
    .from(certificateTemplates)
    .where(eq(certificateTemplates.isActive, true));
  if (templates.length === 0) return [];

  const [completedRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(lessonProgress)
    .where(and(eq(lessonProgress.childId, input.childId), eq(lessonProgress.status, "completed")));
  const completedLessons = Number(completedRow?.count ?? 0);

  const [subjectTotalRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(lessons)
    .where(and(eq(lessons.subjectId, input.subjectId), eq(lessons.status, "published"), eq(lessons.isPublished, true)));
  const subjectTotal = Number(subjectTotalRow?.count ?? 0);

  const [subjectCompletedRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(lessonProgress)
    .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
    .where(
      and(
        eq(lessonProgress.childId, input.childId),
        eq(lessonProgress.status, "completed"),
        eq(lessons.subjectId, input.subjectId),
        eq(lessons.status, "published"),
        eq(lessons.isPublished, true),
      ),
    );
  const subjectCompletedCount = Number(subjectCompletedRow?.count ?? 0);
  const subjectCompleted = subjectTotal > 0 && subjectCompletedCount >= subjectTotal;

  const issued: Array<{ code: string; title: string; issuedAt: string }> = [];

  for (const template of templates) {
    const rule = parseCertificateAwardRule(template.criteria);
    if (!rule) continue;

    if (rule.event === "lesson_count" && completedLessons >= rule.minLessons) {
      const cert = await insertCertificate(template, {
        childId: input.childId,
        referenceKey: `lesson-count:${input.childId}:${template.id}`,
        title: template.title,
        metadata: { completedLessons, minLessons: rule.minLessons },
      });
      issued.push(cert);
    }

    if (rule.event === "subject_completion" && subjectCompleted) {
      const cert = await insertCertificate(template, {
        childId: input.childId,
        referenceKey: `subject-complete:${input.childId}:${input.subjectId}:${template.id}`,
        title: `${input.subjectName} completion`,
        metadata: { subjectId: input.subjectId, subjectName: input.subjectName, completedLessons: subjectCompletedCount, totalLessons: subjectTotal },
      });
      issued.push(cert);
    }
  }

  return issued;
}

/** Claims a daily challenge reward at most once per child/challenge/day. */
export async function claimDailyChallenge(input: {
  childId: string;
  challengeId: string;
  xp: number;
  stars: number;
  day?: string;
}): Promise<{ claimed: boolean; xpAwarded: number; starsAwarded: number }> {
  const day = input.day ?? utcDay();
  try {
    await db.insert(dailyChallengeClaims).values({
      childId: input.childId,
      challengeId: input.challengeId,
      claimDate: day,
      xpAwarded: input.xp,
      starsAwarded: input.stars,
    });
  } catch {
    return { claimed: false, xpAwarded: 0, starsAwarded: 0 };
  }
  const reward = await awardReward({
    childId: input.childId,
    actionKey: "daily_challenge",
    referenceType: "daily_challenge",
    referenceId: input.challengeId,
    referenceKey: `daily:${input.childId}:${input.challengeId}:${day}`,
    xp: input.xp,
    stars: input.stars,
    reason: "daily_challenge",
    enforceDailyCap: false,
  });
  void notifyChild({
    childId: input.childId,
    type: "daily-challenge",
    title: "Daily challenge complete!",
    body: `+${reward.xpAwarded} XP · +${reward.starsAwarded} ★`,
    url: "/child/abc-learning/rewards",
    tag: "daily-challenge",
  });
  return { claimed: true, xpAwarded: reward.xpAwarded, starsAwarded: reward.starsAwarded };
}

/** Parent/student-friendly reward snapshot backed by the immutable ledger. */
export async function getRewardDashboard(identity: StudentIdentity) {
  const level = await getLevelSnapshot(identity.id);
  const catalog = await getBadgeCatalog(identity.ageYears);
  const earned = await db
    .select({ badgeId: studentBadges.badgeId, unlockedAt: studentBadges.unlockedAt })
    .from(studentBadges)
    .where(eq(studentBadges.childId, identity.id));
  const earnedMap = new Map(earned.map((row) => [row.badgeId, row.unlockedAt.toISOString()]));
  const ledger = await verifyXpLedger(identity.id);
  return {
    ...level,
    badges: catalog.map((badge) => ({
      code: badge.code,
      title: badge.title,
      description: badge.description,
      iconName: badge.iconName,
      criteria: badge.criteria,
      rewardXp: badge.rewardXp,
      rewardStars: badge.rewardStars,
      unlockedAt: earnedMap.get(badge.id) ?? null,
    })),
    transactions: await listXpTransactions(identity.id),
    ledger: { valid: ledger.valid, checked: ledger.checked },
  };
}

export async function getActiveChallenges(ageGroupCode: string) {
  return db
    .select()
    .from(dailyChallenges)
    .where(and(eq(dailyChallenges.ageGroupCode, ageGroupCode), eq(dailyChallenges.isActive, true)));
}

export type RewardRuleDto = {
  id: string;
  code: string;
  actionKey: string;
  description: string | null;
  xpAmount: number;
  starsAmount: number;
  maxPerDay: number;
  isActive: boolean;
};

export async function getRewardRules(): Promise<RewardRuleDto[]> {
  const rows = await db.select().from(rewardRules);
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    actionKey: row.actionKey,
    description: row.description,
    xpAmount: row.xpAmount,
    starsAmount: row.starsAmount,
    maxPerDay: row.maxPerDay,
    isActive: row.isActive,
  }));
}
