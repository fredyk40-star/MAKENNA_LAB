import "server-only";

import { and, desc, eq, inArray } from "drizzle-orm";

import {
  childActivitySessionIds,
  childActivitySessionInfo,
  childActivitySessionSchemas,
  type ChildActivitySessionId,
} from "@/lib/child-activity-sessions";
import { db } from "@/lib/db";
import { childPreferences } from "@/lib/db/schema";

const SESSION_KEY_PREFIX = "activity_session:";

export type ChildActivityResumeSession = {
  activityId: ChildActivitySessionId;
  title: string;
  href: string;
  updatedAt: Date;
};

function preferenceKey(activityId: ChildActivitySessionId): string {
  return `${SESSION_KEY_PREFIX}${activityId}`;
}

function resumeHref(activityId: ChildActivitySessionId, value: string): string {
  if (activityId !== "story-reader") return childActivitySessionInfo[activityId].href;

  try {
    const stored: unknown = JSON.parse(value);
    if (
      typeof stored !== "object" ||
      stored === null ||
      !("version" in stored) ||
      stored.version !== 1 ||
      !("state" in stored)
    ) {
      throw new Error("Saved story session has an invalid envelope.");
    }

    const state = childActivitySessionSchemas["story-reader"].safeParse(stored.state);
    if (!state.success) throw new Error("Saved story session failed validation.");

    return `/child/abc-learning/stories/${encodeURIComponent(state.data.storyId)}?resume=1`;
  } catch (error) {
    console.error("[child-activity-session] Could not resolve saved story route", { error });
    return childActivitySessionInfo[activityId].href;
  }
}

export async function getChildActivitySession(
  childId: string,
  activityId: ChildActivitySessionId,
): Promise<string | null> {
  const [preference] = await db
    .select({ value: childPreferences.value })
    .from(childPreferences)
    .where(and(
      eq(childPreferences.childId, childId),
      eq(childPreferences.key, preferenceKey(activityId)),
    ))
    .limit(1);

  return preference?.value ?? null;
}

export async function saveChildActivitySession(
  childId: string,
  activityId: ChildActivitySessionId,
  value: string,
): Promise<void> {
  const now = new Date();
  await db
    .insert(childPreferences)
    .values({
      childId,
      key: preferenceKey(activityId),
      value,
      updatedAt: now,
    })
    .onDuplicateKeyUpdate({
      set: { value, updatedAt: now },
    });
}

export async function deleteChildActivitySession(
  childId: string,
  activityId: ChildActivitySessionId,
): Promise<void> {
  await db
    .delete(childPreferences)
    .where(and(
      eq(childPreferences.childId, childId),
      eq(childPreferences.key, preferenceKey(activityId)),
    ));
}

export async function getLatestChildActivitySession(
  childId: string,
): Promise<ChildActivityResumeSession | null> {
  const [preference] = await db
    .select({
      key: childPreferences.key,
      updatedAt: childPreferences.updatedAt,
      value: childPreferences.value,
    })
    .from(childPreferences)
    .where(and(
      eq(childPreferences.childId, childId),
      inArray(
        childPreferences.key,
        childActivitySessionIds.map(preferenceKey),
      ),
    ))
    .orderBy(desc(childPreferences.updatedAt))
    .limit(1);

  if (!preference) return null;

  const activityId = childActivitySessionIds.find(
    (candidate) => preference.key === preferenceKey(candidate),
  );
  if (!activityId) return null;

  return {
    activityId,
    updatedAt: preference.updatedAt,
    ...childActivitySessionInfo[activityId],
    href: resumeHref(activityId, preference.value),
  };
}
