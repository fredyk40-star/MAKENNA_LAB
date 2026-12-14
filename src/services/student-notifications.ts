import "server-only";

import { and, desc, eq, inArray, sql } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { studentNotifications } from "@/lib/db/schema";
import type { StudentNotificationItem } from "@/lib/student/dto";
import { sendPushToChild } from "@/services/push";

export type ChildNotificationInput = {
  childId: string;
  type: string;
  title: string;
  body?: string | null;
  url?: string;
  tag?: string;
};

/**
 * Stores a notification in the child's in-app inbox.
 *
 * Notifications are supplementary: a failed insert must never break the action
 * (badge, quiz result, tutor reply) that triggered it.
 */
export async function createStudentNotification(input: {
  childId: string;
  type: string;
  title: string;
  body?: string | null;
}): Promise<void> {
  try {
    await db.insert(studentNotifications).values({
      childId: input.childId,
      type: input.type.slice(0, 40),
      title: input.title.slice(0, 150),
      body: input.body ?? null,
    });
  } catch (error) {
    console.error("[student-notifications] insert failed", error);
  }
}

/** Records an in-app notification and best-effort pushes it to the child's devices. */
export async function notifyChild(input: ChildNotificationInput): Promise<void> {
  await createStudentNotification(input);
  try {
    await sendPushToChild(input.childId, {
      title: input.title,
      body: input.body ?? undefined,
      url: input.url,
      tag: input.tag,
      eventType: input.type,
    });
  } catch (error) {
    console.error("[student-notifications] push failed", error);
  }
}

export async function listStudentNotifications(childId: string, limit = 50): Promise<StudentNotificationItem[]> {
  try {
    const rows = await db
      .select()
      .from(studentNotifications)
      .where(eq(studentNotifications.childId, childId))
      .orderBy(desc(studentNotifications.createdAt))
      .limit(limit);

    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      title: row.title,
      body: row.body,
      senderName: row.senderName,
      attachments: row.attachments,
      actionLabel: row.actionLabel,
      actionUrl: row.actionUrl,
      read: row.read,
      subjectId: row.subjectId,
      contentId: row.contentId,
      contentKind: row.contentKind,
      createdAt: row.createdAt.toISOString(),
    }));
  } catch {
    return [];
  }
}

export async function getUnreadPublishedContentIds(
  childId: string,
  contentKind: "lesson" | "quiz",
  contentIds: string[],
): Promise<Set<string>> {
  if (contentIds.length === 0) return new Set();
  const rows = await db
    .select({ contentId: studentNotifications.contentId })
    .from(studentNotifications)
    .where(
      and(
        eq(studentNotifications.childId, childId),
        eq(studentNotifications.type, "content-published"),
        eq(studentNotifications.contentKind, contentKind),
        eq(studentNotifications.read, false),
        inArray(studentNotifications.contentId, contentIds),
      ),
    );
  return new Set(rows.flatMap((row) => row.contentId ? [row.contentId] : []));
}

export async function getUnreadPublishedContentCountsBySubject(
  childId: string,
  subjectIds: string[],
  contentKinds: Array<"lesson" | "quiz">,
): Promise<Map<string, number>> {
  if (subjectIds.length === 0 || contentKinds.length === 0) return new Map();
  const rows = await db
    .select({
      subjectId: studentNotifications.subjectId,
      count: sql<number>`count(*)`,
    })
    .from(studentNotifications)
    .where(
      and(
        eq(studentNotifications.childId, childId),
        eq(studentNotifications.type, "content-published"),
        eq(studentNotifications.read, false),
        inArray(studentNotifications.contentKind, contentKinds),
        inArray(studentNotifications.subjectId, subjectIds),
      ),
    )
    .groupBy(studentNotifications.subjectId);
  return new Map(rows.flatMap((row) => row.subjectId ? [[row.subjectId, Number(row.count)] as const] : []));
}

export async function markStudentContentNotificationsRead(
  childId: string,
  contentKind: "lesson" | "quiz",
  contentId: string,
): Promise<void> {
  await db
    .update(studentNotifications)
    .set({ read: true, readAt: new Date() })
    .where(
      and(
        eq(studentNotifications.childId, childId),
        eq(studentNotifications.type, "content-published"),
        eq(studentNotifications.contentKind, contentKind),
        eq(studentNotifications.contentId, contentId),
        eq(studentNotifications.read, false),
      ),
    );
}

export async function getStudentUnreadNotificationCount(childId: string): Promise<number> {
  try {
    const [row] = await db
      .select({ value: sql<number>`count(*)` })
      .from(studentNotifications)
      .where(and(eq(studentNotifications.childId, childId), eq(studentNotifications.read, false)));
    return Number(row?.value ?? 0);
  } catch {
    // The table may not exist yet (migration pending) — treat as zero.
    return 0;
  }
}

export async function markStudentNotificationRead(childId: string, notificationId: string): Promise<void> {
  const [row] = await db
    .select({ id: studentNotifications.id })
    .from(studentNotifications)
    .where(and(eq(studentNotifications.id, notificationId), eq(studentNotifications.childId, childId)))
    .limit(1);
  if (!row) {
    throw new AuthError("not_found", "Notification not found.");
  }
  await db
    .update(studentNotifications)
    .set({ read: true, readAt: new Date() })
    .where(eq(studentNotifications.id, notificationId));
}

/**
 * Marks every unread notification for a learner as read. Returns the number of
 * notifications that were flipped so callers can report accurate progress.
 */
export async function markAllStudentNotificationsRead(childId: string): Promise<number> {
  const result = await db
    .update(studentNotifications)
    .set({ read: true, readAt: new Date() })
    .where(and(eq(studentNotifications.childId, childId), eq(studentNotifications.read, false)));
  const affectedRows = (result as { affectedRows?: number | bigint }).affectedRows;
  return Number(affectedRows ?? 0);
}
