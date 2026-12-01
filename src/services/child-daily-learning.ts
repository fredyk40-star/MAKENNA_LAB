import "server-only";

import { and, eq } from "drizzle-orm";

import {
  DAILY_MISSION_ACTIVITY_KEY,
  getCurrentStreakForToday,
  getUtcDateKey,
  isDailyMissionComplete,
} from "@/lib/daily-learning";
import { db } from "@/lib/db";
import { numberActivityProgress, studentStreaks } from "@/lib/db/schema";

export async function getChildDailyLearningSummary(childId: string) {
  const [streakRows, missionRows] = await Promise.all([
    db
      .select({
        currentStreak: studentStreaks.currentStreak,
        longestStreak: studentStreaks.longestStreak,
        lastActivityDate: studentStreaks.lastActivityDate,
      })
      .from(studentStreaks)
      .where(eq(studentStreaks.childId, childId))
      .limit(1),
    db
      .select({ lastActivityAt: numberActivityProgress.lastActivityAt })
      .from(numberActivityProgress)
      .where(
        and(
          eq(numberActivityProgress.childId, childId),
          eq(numberActivityProgress.activityKey, DAILY_MISSION_ACTIVITY_KEY),
        ),
      )
      .limit(1),
  ]);

  const streak = streakRows[0];
  return {
    currentStreak: getCurrentStreakForToday(streak, getUtcDateKey()),
    longestStreak: streak?.longestStreak ?? 0,
    missionComplete: isDailyMissionComplete(missionRows[0]?.lastActivityAt),
  };
}
