import "server-only";

import { desc, eq, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { getEligibleNumberRewardKeys } from "@/lib/child-numbers";
import { childRewards } from "@/lib/db/schema/alphabet";
import { numberActivityProgress } from "@/lib/db/schema/numbers";
import { touchStreak } from "@/services/rewards";

export type NumberActivityProgress = {
  id: string;
  activityKey: string;
  completionCount: number;
  totalPoints: number;
  bestScore: number;
  lastActivityAt: Date;
};

export async function listChildNumberProgress(childId: string): Promise<NumberActivityProgress[]> {
  return db
    .select({
      id: numberActivityProgress.id,
      activityKey: numberActivityProgress.activityKey,
      completionCount: numberActivityProgress.completionCount,
      totalPoints: numberActivityProgress.totalPoints,
      bestScore: numberActivityProgress.bestScore,
      lastActivityAt: numberActivityProgress.lastActivityAt,
    })
    .from(numberActivityProgress)
    .where(eq(numberActivityProgress.childId, childId))
    .orderBy(desc(numberActivityProgress.lastActivityAt));
}

export async function recordChildNumberActivity(
  childId: string,
  activityKey: string,
  score: number,
): Promise<string[]> {
  const points = Math.floor(score / 20);
  const now = new Date();

  await db
    .insert(numberActivityProgress)
    .values({
      childId,
      activityKey,
      completionCount: 1,
      totalPoints: points,
      bestScore: score,
      lastActivityAt: now,
      updatedAt: now,
    })
    .onDuplicateKeyUpdate({
      set: {
        completionCount: sql`${numberActivityProgress.completionCount} + 1`,
        totalPoints: sql`GREATEST(${numberActivityProgress.totalPoints}, ${points})`,
        bestScore: sql`GREATEST(${numberActivityProgress.bestScore}, ${score})`,
        lastActivityAt: now,
        updatedAt: now,
      },
    });

  await touchStreak(childId);

  const progress = await listChildNumberProgress(childId);
  const eligible = getEligibleNumberRewardKeys(progress);
  if (eligible.length === 0) return [];

  const earnedRows = await db
    .select({ rewardKey: childRewards.rewardKey })
    .from(childRewards)
    .where(eq(childRewards.childId, childId));
  const earned = new Set(earnedRows.map((row) => row.rewardKey));
  const newlyUnlocked = eligible.filter((key) => !earned.has(key));

  if (newlyUnlocked.length > 0) {
    await db
      .insert(childRewards)
      .values(newlyUnlocked.map((rewardKey) => ({ childId, rewardKey, earnedAt: now })))
      .onDuplicateKeyUpdate({
        set: { rewardKey: sql`${childRewards.rewardKey}` },
      });
  }

  return newlyUnlocked;
}
