export const DAILY_MISSION_ACTIVITY_KEY = "number-practice-counting" as const;

export function getUtcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getCurrentStreakForToday(
  streak: { currentStreak: number; lastActivityDate: string | null } | undefined,
  today = getUtcDateKey(),
): number {
  if (!streak) return 0;

  const yesterday = new Date(`${today}T00:00:00.000Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayKey = getUtcDateKey(yesterday);

  return streak.lastActivityDate === today || streak.lastActivityDate === yesterdayKey
    ? streak.currentStreak
    : 0;
}

export function isDailyMissionComplete(
  lastActivityAt: Date | null | undefined,
  today = getUtcDateKey(),
): boolean {
  return lastActivityAt !== null
    && lastActivityAt !== undefined
    && getUtcDateKey(lastActivityAt) === today;
}
