import "server-only";

import { and, eq, inArray, or } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  children,
  classes,
  lessonClasses,
  notificationEvents,
  notifications,
  parentProfiles,
  roles,
  studentNotifications,
  userRoles,
  users,
} from "@/lib/db/schema";
import {
  publishedContentCopy,
  type ContentAudience,
  type ContentKind,
} from "@/lib/notifications/publish";
import { isDuplicateKeyError } from "@/lib/notifications/idempotency";
import { sendPushToChildren, sendPushToUsers } from "@/services/push";

export type AudienceRecipients = {
  audience: ContentAudience;
  classIds: string[];
  childIds: string[];
  parentUserIds: string[];
};

export type ContentNotificationSummary = {
  scope: ContentAudience["scope"];
  parentCount: number;
  childCount: number;
  /** True when this publish event was already dispatched (idempotent retry). */
  duplicate?: boolean;
};

/**
 * Resolves every active parent account. This is the same audience used by the
 * developer broadcast so a catalogue-wide publish and an announcement agree.
 */
export async function getActiveParentUserIds(): Promise<string[]> {
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(and(eq(users.status, "active"), eq(roles.code, "parent")));
  return [...new Set(rows.map((row) => row.id))];
}

export async function resolveAllParentAudience(): Promise<AudienceRecipients> {
  const parentUserIds = await getActiveParentUserIds();
  return {
    audience: {
      scope: "all",
      classNames: [],
      childCount: 0,
      familyCount: parentUserIds.length,
    },
    classIds: [],
    childIds: [],
    parentUserIds,
  };
}

/**
 * Resolves families and learners for one or more classes.
 *
 * Class visibility in `visibleLessonCondition` accepts either the seeded
 * `children.classId` link or a matching `schoolClass` name/code, so audience
 * targeting must do the same or some eligible learners are missed.
 */
export async function resolveClassAudience(rawClassIds: string[]): Promise<AudienceRecipients> {
  const classIds = [...new Set(rawClassIds.map((id) => id.trim()).filter(Boolean))];
  if (classIds.length === 0) return resolveAllParentAudience();

  const classRows = await db
    .select({ id: classes.id, name: classes.name, code: classes.code })
    .from(classes)
    .where(inArray(classes.id, classIds));
  const classNames = [...new Set(classRows.map((row) => row.name.trim()).filter(Boolean))];
  const classCodes = [...new Set(classRows.map((row) => row.code.trim()).filter(Boolean))];

  const classMatch = classCodes.length
    ? or(inArray(children.classId, classIds), inArray(children.schoolClass, [...classNames, ...classCodes]))
    : or(inArray(children.classId, classIds), inArray(children.schoolClass, classNames));

  const rows = await db
    .select({
      childId: children.id,
      parentUserId: parentProfiles.userId,
      parentStatus: users.status,
    })
    .from(children)
    .innerJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
    .innerJoin(users, eq(users.id, parentProfiles.userId))
    .where(and(eq(children.status, "active"), classMatch));

  const childIds = [...new Set(rows.filter((row) => row.parentStatus === "active").map((row) => row.childId))];
  const parentUserIds = [
    ...new Set(rows.filter((row) => row.parentStatus === "active").map((row) => row.parentUserId)),
  ];

  return {
    audience: {
      scope: "classes",
      classNames,
      childCount: childIds.length,
      familyCount: parentUserIds.length,
    },
    classIds,
    childIds,
    parentUserIds,
  };
}

export async function getLessonAudienceRecipients(lessonId: string): Promise<AudienceRecipients> {
  const rows = await db
    .select({ classId: lessonClasses.classId })
    .from(lessonClasses)
    .where(eq(lessonClasses.lessonId, lessonId));
  const classIds = [...new Set(rows.map((row) => row.classId))];
  return classIds.length > 0 ? resolveClassAudience(classIds) : resolveAllParentAudience();
}

export async function getLessonAudience(lessonId: string): Promise<ContentAudience> {
  return (await getLessonAudienceRecipients(lessonId)).audience;
}

function chunks<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

/**
 * Stores parent/child inbox rows and sends best-effort pushes. Notifications are
 * supplementary: publication must succeed even if the push service or an inbox
 * insert fails, so this function never throws.
 */
export async function notifyPublishedContent(input: {
  kind: ContentKind;
  contentTitle: string;
  recipients: AudienceRecipients;
  childUrl: string;
  /**
   * Stable key for this publish event, e.g. `lesson:publish:<id>`. When
   * supplied, a retried publish is a no-op: the unique `notification_events`
   * row prevents duplicate inbox rows and duplicate pushes.
   */
  eventKey?: string;
}): Promise<ContentNotificationSummary> {
  const { audience, parentUserIds, childIds } = input.recipients;
  const summary: ContentNotificationSummary = {
    scope: audience.scope,
    parentCount: 0,
    childCount: 0,
  };

  if (input.eventKey) {
    try {
      await db.insert(notificationEvents).values({
        eventKey: input.eventKey.slice(0, 160),
        kind: input.kind,
        parentCount: parentUserIds.length,
        childCount: childIds.length,
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        // Already dispatched: report zero delivery rather than the audience
        // size, so callers can tell a retry apart from a fresh publish.
        return { scope: audience.scope, parentCount: 0, childCount: 0, duplicate: true };
      }
      // A logging failure must not block publication; continue and deliver.
      console.error("[content-notifications] idempotency log failed", error);
    }
  }

  try {
    const copy = publishedContentCopy({
      kind: input.kind,
      contentTitle: input.contentTitle,
      scope: audience.scope,
      classNames: audience.classNames,
    });

    if (parentUserIds.length > 0) {
      for (const batch of chunks(parentUserIds, 100)) {
        await db.insert(notifications).values(
          batch.map((userId) => ({
            userId,
            type: "content-published",
            title: copy.title,
            body: copy.body,
            read: false,
          })),
        );
      }
      summary.parentCount = parentUserIds.length;
      void sendPushToUsers(parentUserIds, {
        title: copy.title,
        body: copy.body,
        url: "/parent/notifications",
        tag: "content-published",
        eventType: "content-published",
      }).catch(() => undefined);
    }

    if (childIds.length > 0) {
      for (const batch of chunks(childIds, 100)) {
        await db.insert(studentNotifications).values(
          batch.map((childId) => ({
            childId,
            type: "content-published",
            title: copy.title,
            body: copy.body,
            read: false,
          })),
        );
      }
      summary.childCount = childIds.length;
      void sendPushToChildren(childIds, {
        title: copy.title,
        body: copy.body,
        url: input.childUrl,
        tag: "content-published",
        eventType: "content-published",
      }).catch(() => undefined);
    }
  } catch (error) {
    console.error("[content-notifications] publish notification failed", error);
  }

  return summary;
}
