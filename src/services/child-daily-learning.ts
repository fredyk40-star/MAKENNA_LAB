import "server-only";

import { and, asc, count, eq, gte, inArray, isNull, lt, lte, sql } from "drizzle-orm";

import {
  DAILY_LEARNING_CATALOG_TARGET,
  STARTER_DAILY_LEARNING_ACTIVITIES,
  getCurrentStreakForToday,
  getUtcDateKey,
} from "@/lib/daily-learning";
import { db } from "@/lib/db";
import { childDailyLearningAssignments, childRewards, children, dailyLearningActivities, studentStreaks } from "@/lib/db/schema";
import { AuthError } from "@/lib/auth/errors";
import { sendPushToChild } from "@/services/push";
import { touchStreak } from "@/services/rewards";

export type ChildDailyLearningAssignment = {
  id: string;
  assignedDate: string;
  completed: boolean;
  code: string;
  world: string;
  title: string;
  description: string;
  href: string;
};

async function ensureStarterActivities(): Promise<void> {
  const starterCodes = STARTER_DAILY_LEARNING_ACTIVITIES.map((activity) => activity.code);
  const existing = await db
    .select({ code: dailyLearningActivities.code })
    .from(dailyLearningActivities)
    .where(inArray(dailyLearningActivities.code, starterCodes));
  const existingCodes = new Set(existing.map((activity) => activity.code));
  const missing = STARTER_DAILY_LEARNING_ACTIVITIES.filter((activity) => !existingCodes.has(activity.code));
  if (!missing.length) return;

  await db.insert(dailyLearningActivities).values(
    missing.map((activity) => ({
      ...activity,
      source: "platform",
      minAge: 3,
      maxAge: 18,
    })),
  ).onDuplicateKeyUpdate({
    set: { code: sql`${dailyLearningActivities.code}` },
  });
}

function ageOnDate(dateOfBirth: string, today: string): number {
  const birth = new Date(`${dateOfBirth}T00:00:00.000Z`);
  const current = new Date(`${today}T00:00:00.000Z`);
  let age = current.getUTCFullYear() - birth.getUTCFullYear();
  if (
    current.getUTCMonth() < birth.getUTCMonth()
    || (current.getUTCMonth() === birth.getUTCMonth() && current.getUTCDate() < birth.getUTCDate())
  ) age -= 1;
  return age;
}

function addUtcDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return getUtcDateKey(date);
}

async function ensureAssignmentForDate(
  childId: string,
  date: string,
  age: number,
  sendReminder: boolean,
): Promise<void> {
  const [existing] = await db
    .select({ id: childDailyLearningAssignments.id })
    .from(childDailyLearningAssignments)
    .where(and(
      eq(childDailyLearningAssignments.childId, childId),
      eq(childDailyLearningAssignments.assignedDate, date),
    ))
    .limit(1);
  if (existing) {
    if (sendReminder) await sendDailyReminder(childId, date);
    return;
  }

  const eligibleTasks = and(
    eq(dailyLearningActivities.isActive, true),
    lte(dailyLearningActivities.minAge, age),
    gte(dailyLearningActivities.maxAge, age),
  );
  const [[assignedBefore], [catalogSize]] = await Promise.all([
    db
      .select({ value: count() })
      .from(childDailyLearningAssignments)
      .where(and(
        eq(childDailyLearningAssignments.childId, childId),
        lt(childDailyLearningAssignments.assignedDate, date),
      )),
    db
      .select({ value: count() })
      .from(dailyLearningActivities)
      .where(eligibleTasks),
  ]);
  if (Number(catalogSize?.value ?? 0) === 0) return;

  const offset = Number(assignedBefore?.value ?? 0) % Number(catalogSize?.value ?? 1);
  const [activity] = await db
    .select()
    .from(dailyLearningActivities)
    .where(eligibleTasks)
    .orderBy(asc(dailyLearningActivities.code))
    .limit(1)
    .offset(offset);
  if (!activity) return;

  await db.insert(childDailyLearningAssignments).values({
    childId,
    activityId: activity.id,
    assignedDate: date,
  }).onDuplicateKeyUpdate({
    set: { assignedDate: sql`${childDailyLearningAssignments.assignedDate}` },
  });

  if (sendReminder) await sendDailyReminder(childId, date);
}

async function sendDailyReminder(childId: string, date: string): Promise<void> {
  const [assignment] = await db
    .select({
      id: childDailyLearningAssignments.id,
      notificationSentAt: childDailyLearningAssignments.notificationSentAt,
      title: dailyLearningActivities.title,
      href: dailyLearningActivities.href,
    })
    .from(childDailyLearningAssignments)
    .innerJoin(
      dailyLearningActivities,
      eq(childDailyLearningAssignments.activityId, dailyLearningActivities.id),
    )
    .where(and(
      eq(childDailyLearningAssignments.childId, childId),
      eq(childDailyLearningAssignments.assignedDate, date),
    ))
    .limit(1);
  if (!assignment || assignment.notificationSentAt) return;

  const [claimed] = await db
    .update(childDailyLearningAssignments)
    .set({ notificationSentAt: new Date() })
    .where(and(
      eq(childDailyLearningAssignments.id, assignment.id),
      isNull(childDailyLearningAssignments.notificationSentAt),
    ));
  if (!claimed?.affectedRows) return;

  try {
    const sent = await sendPushToChild(childId, {
      title: "Your learning activity is ready!",
      body: assignment.title,
      url: assignment.href,
      tag: `daily-learning:${date}`,
      eventType: "daily-challenge",
    });
    if (sent === 0) await clearDailyReminderClaim(assignment.id);
  } catch (error) {
    console.error("[child-daily-learning] daily reminder push failed", error);
    await clearDailyReminderClaim(assignment.id);
  }
}

async function clearDailyReminderClaim(assignmentId: string): Promise<void> {
  try {
    await db
      .update(childDailyLearningAssignments)
      .set({ notificationSentAt: null })
      .where(eq(childDailyLearningAssignments.id, assignmentId));
  } catch (error) {
    console.error("[child-daily-learning] could not release reminder claim", error);
  }
}

export async function getChildDailyLearningSummary(childId: string) {
  const today = getUtcDateKey();
  await ensureStarterActivities();
  const [profile] = await db
    .select({ dateOfBirth: children.dateOfBirth })
    .from(children)
    .where(eq(children.id, childId))
    .limit(1);
  const age = profile ? ageOnDate(profile.dateOfBirth, today) : 8;
  const [completedRows] = await db
    .select({ value: count() })
    .from(childDailyLearningAssignments)
    .where(and(
      eq(childDailyLearningAssignments.childId, childId),
      sql`${childDailyLearningAssignments.completedAt} IS NOT NULL`,
    ));
  const completedCount = Number(completedRows?.value ?? 0);
  for (let offset = 0; offset < 7; offset += 1) {
    await ensureAssignmentForDate(childId, addUtcDays(today, offset), age, offset === 0);
  }

  const [streakRows, todayRows] = await Promise.all([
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
      .select({
        id: childDailyLearningAssignments.id,
        assignedDate: childDailyLearningAssignments.assignedDate,
        completedAt: childDailyLearningAssignments.completedAt,
        code: dailyLearningActivities.code,
        world: dailyLearningActivities.world,
        title: dailyLearningActivities.title,
        description: dailyLearningActivities.description,
        href: dailyLearningActivities.href,
      })
      .from(childDailyLearningAssignments)
      .innerJoin(
        dailyLearningActivities,
        eq(childDailyLearningAssignments.activityId, dailyLearningActivities.id),
      )
      .where(and(
        eq(childDailyLearningAssignments.childId, childId),
        eq(childDailyLearningAssignments.assignedDate, today),
      ))
      .limit(1),
  ]);

  const [catalogRows, offlineAssignments] = await Promise.all([
    db
      .select({ value: count() })
      .from(dailyLearningActivities)
      .where(eq(dailyLearningActivities.isActive, true)),
    db
      .select({
        id: childDailyLearningAssignments.id,
        assignedDate: childDailyLearningAssignments.assignedDate,
        completedAt: childDailyLearningAssignments.completedAt,
        code: dailyLearningActivities.code,
        world: dailyLearningActivities.world,
        title: dailyLearningActivities.title,
        description: dailyLearningActivities.description,
        href: dailyLearningActivities.href,
      })
      .from(childDailyLearningAssignments)
      .innerJoin(
        dailyLearningActivities,
        eq(childDailyLearningAssignments.activityId, dailyLearningActivities.id),
      )
      .where(and(
        eq(childDailyLearningAssignments.childId, childId),
        gte(childDailyLearningAssignments.assignedDate, today),
        lte(childDailyLearningAssignments.assignedDate, addUtcDays(today, 6)),
      )),
  ]);
  const streak = streakRows[0];
  const task = todayRows[0];
  const toAssignment = (item: (typeof offlineAssignments)[number]): ChildDailyLearningAssignment => ({
    id: item.id,
    assignedDate: item.assignedDate,
    completed: Boolean(item.completedAt),
    code: item.code,
    world: item.world,
    title: item.title,
    description: item.description,
    href: item.href,
  });
  return {
    currentStreak: getCurrentStreakForToday(streak, getUtcDateKey()),
    longestStreak: streak?.longestStreak ?? 0,
    completedCount,
    catalogSize: Number(catalogRows[0]?.value ?? 0),
    catalogTarget: DAILY_LEARNING_CATALOG_TARGET,
    assignment: task ? toAssignment(task) : null,
    offlineAssignments: offlineAssignments.map(toAssignment),
  };
}

export async function completeChildDailyLearningAssignment(
  childId: string,
  assignmentId: string,
): Promise<{ completed: boolean }> {
  const [assignment] = await db
    .select({
      id: childDailyLearningAssignments.id,
      assignedDate: childDailyLearningAssignments.assignedDate,
      completedAt: childDailyLearningAssignments.completedAt,
    })
    .from(childDailyLearningAssignments)
    .where(and(
      eq(childDailyLearningAssignments.id, assignmentId),
      eq(childDailyLearningAssignments.childId, childId),
    ))
    .limit(1);
  if (!assignment) throw new AuthError("not_found", "Daily learning assignment not found.");
  if (assignment.completedAt) return { completed: false };
  if (assignment.assignedDate > getUtcDateKey()) {
    throw new AuthError("invalid_token", "This activity is not available yet.");
  }

  await db
    .update(childDailyLearningAssignments)
    .set({ completedAt: new Date() })
    .where(and(
      eq(childDailyLearningAssignments.id, assignmentId),
      eq(childDailyLearningAssignments.childId, childId),
      isNull(childDailyLearningAssignments.completedAt),
    ));
  await touchStreak(childId, assignment.assignedDate);

  // Idempotent daily reward marker (uses existing child_rewards table).
  await db.insert(childRewards).values({
    childId,
    rewardKey: `daily-mission:${assignment.assignedDate}`,
  }).onDuplicateKeyUpdate({ set: { rewardKey: sql`${childRewards.rewardKey}` } });

  return { completed: true };
}
