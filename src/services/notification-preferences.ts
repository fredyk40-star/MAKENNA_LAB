import "server-only";

import { and, eq, inArray } from "drizzle-orm";

import { db } from "@/lib/db";
import { notificationPreferences } from "@/lib/db/schema";
import { mergeNotificationPreferences } from "@/lib/notifications/preferences";

export type NotificationOwner = {
  userId?: string | null;
  childId?: string | null;
};

type NormalizedOwner = {
  userId: string | null;
  childId: string | null;
  /** Stable unique prefix, e.g. `user:<id>` or `child:<id>`. */
  key: string;
};

function normalizeOwner(owner: NotificationOwner): NormalizedOwner {
  if (owner.childId) {
    return { userId: null, childId: owner.childId, key: `child:${owner.childId}` };
  }
  if (owner.userId) {
    return { userId: owner.userId, childId: null, key: `user:${owner.userId}` };
  }
  throw new Error("A notification owner (user or child) is required.");
}

/** Returns the effective preference map, defaulting every known event to on. */
export async function getNotificationPreferences(
  owner: NotificationOwner,
): Promise<Record<string, boolean>> {
  return (await getNotificationPreferenceState(owner)).preferences;
}

export type NotificationPreferenceState = {
  preferences: Record<string, boolean>;
  /** Event types a parent has locked so the child cannot change them. */
  locked: Record<string, boolean>;
};

/** Effective preferences plus which categories a parent has pinned. */
export async function getNotificationPreferenceState(
  owner: NotificationOwner,
): Promise<NotificationPreferenceState> {
  const normalized = normalizeOwner(owner);
  try {
    const rows = await db
      .select({
        eventType: notificationPreferences.eventType,
        enabled: notificationPreferences.enabled,
        parentLocked: notificationPreferences.parentLocked,
      })
      .from(notificationPreferences)
      .where(
        normalized.childId
          ? eq(notificationPreferences.childId, normalized.childId)
          : eq(notificationPreferences.userId, normalized.userId!),
      );
    const locked: Record<string, boolean> = {};
    for (const row of rows) {
      if (row.parentLocked) locked[row.eventType] = true;
    }
    return { preferences: mergeNotificationPreferences(rows), locked };
  } catch (error) {
    // Preferences are supplementary: never block the settings page on a
    // transient database error.
    console.error("[notification-preferences] read failed", error);
    return { preferences: mergeNotificationPreferences([]), locked: {} };
  }
}

/**
 * Upserts only the supplied, already-validated event categories.
 *
 * `respectParentLock` is set when a child edits their own preferences: rows a
 * parent has locked are left untouched. Parents pass `parentLock` instead to
 * pin or release the categories they submit.
 */
export async function setNotificationPreferences(
  owner: NotificationOwner,
  preferences: Record<string, boolean>,
  options: { parentLock?: boolean; respectParentLock?: boolean } = {},
): Promise<void> {
  const normalized = normalizeOwner(owner);
  const entries = Object.entries(preferences);
  if (entries.length === 0) return;

  let lockedTypes = new Set<string>();
  if (options.respectParentLock && normalized.childId) {
    try {
      const lockedRows = await db
        .select({ eventType: notificationPreferences.eventType })
        .from(notificationPreferences)
        .where(
          and(
            eq(notificationPreferences.parentLocked, true),
            eq(notificationPreferences.childId, normalized.childId),
          ),
        );
      lockedTypes = new Set(lockedRows.map((row) => row.eventType));
    } catch (error) {
      console.error("[notification-preferences] lock lookup failed", error);
    }
  }

  for (const [eventType, enabled] of entries) {
    if (options.respectParentLock && lockedTypes.has(eventType)) continue;
    const set =
      typeof options.parentLock === "boolean"
        ? { enabled, parentLocked: options.parentLock, updatedAt: new Date() }
        : { enabled, updatedAt: new Date() };
    await db
      .insert(notificationPreferences)
      .values({
        ownerKey: `${normalized.key}:${eventType}`,
        userId: normalized.userId,
        childId: normalized.childId,
        eventType,
        enabled,
        parentLocked: options.parentLock ?? false,
      })
      .onDuplicateKeyUpdate({ set });
  }
}

/**
 * Ids of owners who explicitly turned off `eventType`. Missing rows are treated
 * as enabled, so the delivery layer only filters on an explicit opt-out.
 */
export async function getDisabledOwnerIds(
  ownerType: "user" | "child",
  ownerIds: string[],
  eventType: string | undefined,
): Promise<Set<string>> {
  if (!eventType || ownerIds.length === 0) return new Set();
  try {
    const rows =
      ownerType === "user"
        ? await db
            .select({ ownerId: notificationPreferences.userId })
            .from(notificationPreferences)
            .where(
              and(
                eq(notificationPreferences.eventType, eventType),
                eq(notificationPreferences.enabled, false),
                inArray(notificationPreferences.userId, ownerIds),
              ),
            )
        : await db
            .select({ ownerId: notificationPreferences.childId })
            .from(notificationPreferences)
            .where(
              and(
                eq(notificationPreferences.eventType, eventType),
                eq(notificationPreferences.enabled, false),
                inArray(notificationPreferences.childId, ownerIds),
              ),
            );
    return new Set(rows.map((row) => row.ownerId).filter((id): id is string => Boolean(id)));
  } catch (error) {
    // A preference lookup failure must not stop a push that is otherwise valid.
    console.error("[notification-preferences] delivery filter failed", error);
    return new Set();
  }
}
