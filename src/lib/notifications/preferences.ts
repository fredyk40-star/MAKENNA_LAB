/**
 * Canonical notification event categories shown in Settings.
 *
 * These values are stored verbatim in `notification_preferences.event_type` and
 * attached to push payloads as `eventType`, so the delivery layer can skip an
 * account that turned that category off. A missing preference row means
 * "enabled" (opt-out model).
 */

export type NotificationEventType =
  | "content-published"
  | "lesson"
  | "quiz"
  | "badge"
  | "daily-challenge"
  | "ai-tutor"
  | "announcement"
  | "weekly-digest";

export type NotificationEventDefinition = {
  type: NotificationEventType;
  label: string;
  description: string;
};

export const NOTIFICATION_EVENT_TYPES: readonly NotificationEventDefinition[] = [
  {
    type: "content-published",
    label: "New lessons & quizzes",
    description: "When a lesson, quiz or study pack is published for your family.",
  },
  {
    type: "lesson",
    label: "Lesson progress",
    description: "When a child completes a lesson.",
  },
  {
    type: "quiz",
    label: "Quiz results",
    description: "When a quiz is finished or scored.",
  },
  {
    type: "badge",
    label: "Badges & achievements",
    description: "When a badge or achievement is unlocked.",
  },
  {
    type: "daily-challenge",
    label: "Daily challenges",
    description: "When a daily challenge is ready or completed.",
  },
  {
    type: "ai-tutor",
    label: "Makenna AI replies",
    description: "When the AI tutor replies to a child.",
  },
  {
    type: "announcement",
    label: "Announcements",
    description: "Important messages from the MAKENNA LAB team.",
  },
  {
    type: "weekly-digest",
    label: "Weekly summary email",
    description: "A Monday email summarising each child's activity for the past week.",
  },
] as const;

export const DEFAULT_EVENT_PREFERENCES: Record<string, boolean> = Object.fromEntries(
  NOTIFICATION_EVENT_TYPES.map((event) => [event.type, true]),
);

export function isKnownEventType(value: string): value is NotificationEventType {
  return NOTIFICATION_EVENT_TYPES.some((event) => event.type === value);
}

/** Starts from "everything on" and applies only known stored rows. */
export function mergeNotificationPreferences(
  stored: Iterable<{ eventType: string; enabled: boolean }>,
): Record<string, boolean> {
  const merged: Record<string, boolean> = { ...DEFAULT_EVENT_PREFERENCES };
  for (const row of stored) {
    if (isKnownEventType(row.eventType)) merged[row.eventType] = row.enabled;
  }
  return merged;
}

/** Narrows untrusted API input to known event types only. */
export function sanitizePreferenceInput(input: unknown): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  if (!input || typeof input !== "object") return result;
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (isKnownEventType(key) && typeof value === "boolean") result[key] = value;
  }
  return result;
}
