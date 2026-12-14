import "server-only";

import { and, eq, inArray, or, type SQL } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  children,
  childCredentials,
  classes,
  lessonClasses,
  notificationEvents,
  notifications,
  parentProfiles,
  parentConsents,
  roles,
  studentNotifications,
  userRoles,
  users,
} from "@/lib/db/schema";
import { hasCurrentParentConsent, PARENT_CONSENT_VERSION } from "@/lib/parent/consent";
import {
  publishedContentCopy,
  isContentNotificationEligible,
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

/**
 * Active learners whose family consent is current — the same set catalogue
 * publishes notify. Used by the developer broadcast's student audience.
 */
export async function getActiveChildIds(): Promise<string[]> {
  const rows = await eligibleChildRows();
  return [...new Set(rows.map((row) => row.childId))];
}

export async function getActiveChildParentUserIds(): Promise<string[]> {
  const rows = await eligibleChildRows();
  return [...new Set(rows.map((row) => row.parentUserId))];
}

export async function resolveAllParentAudience(): Promise<AudienceRecipients> {
  const parentUserIds = await getActiveParentUserIds();
  const childRows = await eligibleChildRows();
  const childIds = childRows.map((row) => row.childId);
  return {
    audience: {
      scope: "all",
      classNames: [],
      childCount: childIds.length,
      familyCount: parentUserIds.length,
    },
    classIds: [],
    childIds,
    parentUserIds,
  };
}

async function eligibleChildRows(classMatch?: SQL) {
  const conditions = [
    eq(children.status, "active"),
    eq(users.status, "active"),
    eq(parentConsents.consentVersion, PARENT_CONSENT_VERSION),
  ];
  if (classMatch) conditions.push(classMatch);
  const rows = await db
    .select({
      childId: children.id,
      parentUserId: parentProfiles.userId,
      ageYears: children.ageYears,
      lessonsEnabled: childCredentials.lessonsEnabled,
      quizzesEnabled: childCredentials.quizzesEnabled,
      consentStatus: parentConsents.status,
      consentVersion: parentConsents.consentVersion,
      consentPurposes: parentConsents.purposes,
      consentPolicyHash: parentConsents.policyHash,
      consentGrantedAt: parentConsents.grantedAt,
      consentRevokedAt: parentConsents.revokedAt,
    })
    .from(children)
    .innerJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
    .innerJoin(users, eq(users.id, parentProfiles.userId))
    .innerJoin(childCredentials, eq(childCredentials.childId, children.id))
    .innerJoin(parentConsents, eq(parentConsents.childId, children.id))
    .where(and(...conditions));

  return rows.filter((row) =>
    hasCurrentParentConsent({
      status: row.consentStatus,
      version: row.consentVersion,
      purposes: row.consentPurposes,
      policyHash: row.consentPolicyHash,
      grantedAt: row.consentGrantedAt,
      revokedAt: row.consentRevokedAt,
    }),
  );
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

  const rows = await eligibleChildRows(classMatch);
  const childIds = [...new Set(rows.map((row) => row.childId))];
  const parentUserIds = [...new Set(rows.map((row) => row.parentUserId))];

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
  subjectId: string;
  contentId: string;
  minAge: number;
  maxAge: number;
  notifyParents?: boolean;
  /**
   * Stable key for this publish event, e.g. `lesson:publish:<id>`. When
   * supplied, a retried publish is a no-op: the unique `notification_events`
   * row prevents duplicate inbox rows and duplicate pushes.
   */
  eventKey?: string;
}): Promise<ContentNotificationSummary> {
  const { audience } = input.recipients;
  const parentUserIds = input.notifyParents === false ? [] : input.recipients.parentUserIds;
  let childIds: string[] = [];
  try {
    if (input.recipients.childIds.length > 0) {
      const eligibleRows = await db
        .select({
          id: children.id,
          ageYears: children.ageYears,
          lessonsEnabled: childCredentials.lessonsEnabled,
          quizzesEnabled: childCredentials.quizzesEnabled,
        })
        .from(children)
        .innerJoin(childCredentials, eq(childCredentials.childId, children.id))
        .where(
          and(
            eq(children.status, "active"),
            inArray(children.id, input.recipients.childIds),
          ),
        );
      const permission = input.kind === "quiz" ? "quizzesEnabled" : "lessonsEnabled";
      childIds = eligibleRows
        .filter((row) =>
          isContentNotificationEligible({
            ageYears: row.ageYears,
            minAge: input.minAge,
            maxAge: input.maxAge,
            permissionEnabled: row[permission],
          }),
        )
        .map((row) => row.id);
    }
  } catch (error) {
    console.error("[content-notifications] recipient filtering failed", error);
    return { scope: audience.scope, parentCount: 0, childCount: 0 };
  }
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

  const copy = publishedContentCopy({
    kind: input.kind,
    contentTitle: input.contentTitle,
    scope: audience.scope,
    classNames: audience.classNames,
  });

  if (parentUserIds.length > 0) {
    try {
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
    } catch (error) {
      console.error("[content-notifications] parent inbox insert failed", error);
    }
    void sendPushToUsers(parentUserIds, {
      title: copy.title,
      body: copy.body,
      url: "/parent/notifications",
      tag: "content-published",
      eventType: "content-published",
    }).catch((error) => console.error("[content-notifications] parent push failed", error));
  }

  if (childIds.length > 0) {
    try {
      for (const batch of chunks(childIds, 100)) {
        await db.insert(studentNotifications).values(
          batch.map((childId) => ({
            childId,
            type: "content-published",
            subjectId: input.subjectId,
            contentId: input.contentId,
            contentKind: input.kind === "quiz" ? "quiz" : "lesson",
            title: copy.title,
            body: copy.body,
            read: false,
          })),
        );
      }
      summary.childCount = childIds.length;
    } catch (error) {
      console.error("[content-notifications] student inbox insert failed", error);
    }
    void sendPushToChildren(childIds, {
      title: copy.title,
      body: copy.body,
      url: input.childUrl,
      tag: "content-published",
      eventType: "content-published",
    }).catch((error) => console.error("[content-notifications] student push failed", error));
  }

  return summary;
}
