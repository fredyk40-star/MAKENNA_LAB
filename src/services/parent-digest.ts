import "server-only";

import { and, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  children,
  lessonProgress,
  notificationPreferences,
  parentDigestSends,
  parentProfiles,
  quizAttempts,
  studentStreaks,
  users,
  xpTransactions,
} from "@/lib/db/schema";
import { sendParentWeeklyDigestEmail, type WeeklyDigestChild } from "@/services/email";

/**
 * Weekly parent digest.
 *
 * One email per parent summarising the last seven days for each active child.
 * `parent_digest_sends` is unique on (user, week) so a retried cron run can
 * never email the same parent twice, and parents with no activity are skipped
 * so the email stays worth opening.
 */

export type WeeklyDigestResult = {
  weekStart: string;
  dryRun: boolean;
  parents: number;
  emailed: number;
  skippedNoActivity: number;
  skippedPreference: number;
  alreadySent: number;
  failed: number;
};

/** Monday of the current UTC week, e.g. "2026-12-07". */
export function digestWeekStart(now = new Date()): string {
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

function weekLabel(weekStart: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${weekStart}T00:00:00Z`));
}

export async function sendWeeklyParentDigests(
  options: { dryRun?: boolean; now?: Date } = {},
): Promise<WeeklyDigestResult> {
  const now = options.now ?? new Date();
  const weekStart = digestWeekStart(now);
  const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const dryRun = options.dryRun ?? false;

  const result: WeeklyDigestResult = {
    weekStart,
    dryRun,
    parents: 0,
    emailed: 0,
    skippedNoActivity: 0,
    skippedPreference: 0,
    alreadySent: 0,
    failed: 0,
  };

  const parentRows = await db
    .select({
      parentId: parentProfiles.id,
      userId: users.id,
      email: users.email,
      fullName: parentProfiles.fullName,
    })
    .from(parentProfiles)
    .innerJoin(users, eq(users.id, parentProfiles.userId))
    .where(and(eq(users.status, "active"), isNotNull(users.emailVerifiedAt)))
    .limit(500);

  if (parentRows.length === 0) return result;
  result.parents = parentRows.length;

  const childRows = await db
    .select({ id: children.id, parentId: children.parentId, firstName: children.firstName })
    .from(children)
    .where(eq(children.status, "active"));

  const childIds = childRows
    .filter((child) => parentRows.some((parent) => parent.parentId === child.parentId))
    .map((child) => child.id);

  if (childIds.length === 0) {
    result.skippedNoActivity = parentRows.length;
    return result;
  }

  const userIds = parentRows.map((parent) => parent.userId);

  const [sentRows, optedOutRows, lessonRows, quizRows, xpRows, streakRows] = await Promise.all([
    db
      .select({ userId: parentDigestSends.userId })
      .from(parentDigestSends)
      .where(and(eq(parentDigestSends.weekStart, weekStart), inArray(parentDigestSends.userId, userIds))),
    db
      .select({ userId: notificationPreferences.userId })
      .from(notificationPreferences)
      .where(
        and(
          inArray(notificationPreferences.userId, userIds),
          eq(notificationPreferences.eventType, "weekly-digest"),
          eq(notificationPreferences.enabled, false),
        ),
      ),
    db
      .select({ childId: lessonProgress.childId, completed: sql<number>`count(*)` })
      .from(lessonProgress)
      .where(
        and(
          inArray(lessonProgress.childId, childIds),
          eq(lessonProgress.status, "completed"),
          gte(lessonProgress.completedAt, since),
        ),
      )
      .groupBy(lessonProgress.childId),
    db
      .select({
        childId: quizAttempts.childId,
        taken: sql<number>`count(*)`,
        average: sql<number>`coalesce(avg(${quizAttempts.score}), 0)`,
      })
      .from(quizAttempts)
      .where(
        and(
          inArray(quizAttempts.childId, childIds),
          eq(quizAttempts.status, "completed"),
          gte(quizAttempts.completedAt, since),
        ),
      )
      .groupBy(quizAttempts.childId),
    db
      .select({ childId: xpTransactions.childId, total: sql<number>`coalesce(sum(${xpTransactions.amount}), 0)` })
      .from(xpTransactions)
      .where(and(inArray(xpTransactions.childId, childIds), gte(xpTransactions.createdAt, since)))
      .groupBy(xpTransactions.childId),
    db
      .select({ childId: studentStreaks.childId, currentStreak: studentStreaks.currentStreak })
      .from(studentStreaks)
      .where(inArray(studentStreaks.childId, childIds)),
  ]);

  const sent = new Set(sentRows.map((row) => row.userId));
  const optedOut = new Set(optedOutRows.map((row) => row.userId));

  for (const parent of parentRows) {
    if (sent.has(parent.userId)) {
      result.alreadySent += 1;
      continue;
    }
    if (optedOut.has(parent.userId)) {
      result.skippedPreference += 1;
      continue;
    }

    const digestChildren: WeeklyDigestChild[] = childRows
      .filter((child) => child.parentId === parent.parentId)
      .map((child) => {
        const lessons = lessonRows.find((row) => row.childId === child.id);
        const quiz = quizRows.find((row) => row.childId === child.id);
        const xp = xpRows.find((row) => row.childId === child.id);
        const streak = streakRows.find((row) => row.childId === child.id);
        return {
          name: child.firstName,
          lessonsCompleted: Number(lessons?.completed ?? 0),
          quizzesTaken: Number(quiz?.taken ?? 0),
          averageQuizScore: quiz ? Math.round(Number(quiz.average)) : null,
          xpEarned: Number(xp?.total ?? 0),
          streak: streak?.currentStreak ?? 0,
        };
      })
      .filter((child) => child.lessonsCompleted > 0 || child.quizzesTaken > 0 || child.xpEarned > 0);

    if (digestChildren.length === 0) {
      result.skippedNoActivity += 1;
      continue;
    }

    if (dryRun) {
      result.emailed += 1;
      continue;
    }

    try {
      const delivery = await sendParentWeeklyDigestEmail({
        to: parent.email,
        parentName: parent.fullName,
        weekLabel: weekLabel(weekStart),
        children: digestChildren,
      });
      await db
        .insert(parentDigestSends)
        .values({
          userId: parent.userId,
          weekStart,
          delivered: delivery.delivered,
          transport: delivery.transport,
        })
        .onDuplicateKeyUpdate({
          set: { delivered: delivery.delivered, transport: delivery.transport },
        });
      result.emailed += 1;
    } catch (error) {
      console.error("[parent-digest] send failed", parent.userId, error);
      result.failed += 1;
    }
  }

  return result;
}
