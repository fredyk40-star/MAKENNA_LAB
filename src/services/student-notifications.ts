import "server-only";

import { and, desc, eq, sql } from "drizzle-orm";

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
      read: row.read,
      createdAt: row.createdAt.toISOString(),
    }));
  } catch {
    return [];
  }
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
