import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { children, notifications, parentProfiles, users } from "@/lib/db/schema";
import { truncateNotificationTitle } from "@/lib/notifications/publish";
import { sendPushToUser } from "@/services/push";

/**
 * Records a child milestone in the parent's inbox and pushes it to the parent's
 * subscribed devices. The activity itself must never fail because a
 * notification could not be stored or delivered.
 */
export async function notifyParentOfChildActivity(input: {
  childId: string;
  type: string;
  title: (childName: string) => string;
  body?: string | null;
  tag?: string;
}): Promise<void> {
  try {
    const [row] = await db
      .select({
        firstName: children.firstName,
        parentUserId: parentProfiles.userId,
        parentStatus: users.status,
      })
      .from(children)
      .innerJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
      .innerJoin(users, eq(users.id, parentProfiles.userId))
      .where(eq(children.id, input.childId))
      .limit(1);
    if (!row || row.parentStatus !== "active") return;

    const title = truncateNotificationTitle(input.title(row.firstName.trim() || "Your child"));
    const body = input.body?.trim() || null;
    await db.insert(notifications).values({
      userId: row.parentUserId,
      type: input.type.slice(0, 40),
      title,
      body,
      read: false,
    });
    void sendPushToUser(row.parentUserId, {
      title,
      body: body ?? undefined,
      url: "/parent/notifications",
      tag: input.tag ?? input.type,
      eventType: input.type,
    }).catch(() => undefined);
  } catch (error) {
    console.error("[parent-notifications] milestone notification failed", error);
  }
}
