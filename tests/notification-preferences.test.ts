import { describe, expect, it } from "vitest";

import {
  DEFAULT_EVENT_PREFERENCES,
  isKnownEventType,
  mergeNotificationPreferences,
  sanitizePreferenceInput,
  NOTIFICATION_EVENT_TYPES,
} from "@/lib/notifications/preferences";
import { isDuplicateKeyError, publishEventKey } from "@/lib/notifications/idempotency";

describe("notification event preferences", () => {
  it("defaults every known event to enabled", () => {
    for (const event of NOTIFICATION_EVENT_TYPES) {
      expect(DEFAULT_EVENT_PREFERENCES[event.type]).toBe(true);
    }
  });

  it("recognises only canonical event types", () => {
    expect(isKnownEventType("content-published")).toBe(true);
    expect(isKnownEventType("badge")).toBe(true);
    expect(isKnownEventType("unknown-event")).toBe(false);
    expect(isKnownEventType("")).toBe(false);
  });

  it("merges stored opt-outs while leaving other events enabled", () => {
    const merged = mergeNotificationPreferences([
      { eventType: "badge", enabled: false },
      { eventType: "quiz", enabled: true },
      { eventType: "not-a-real-event", enabled: false },
    ]);

    expect(merged.badge).toBe(false);
    expect(merged.quiz).toBe(true);
    expect(merged["content-published"]).toBe(true);
    expect(merged["not-a-real-event"]).toBeUndefined();
  });

  it("sanitizes untrusted API input to known boolean preferences", () => {
    expect(
      sanitizePreferenceInput({
        badge: false,
        quiz: true,
        hack: true,
        "content-published": "yes",
        lesson: 1,
      }),
    ).toEqual({ badge: false, quiz: true });
  });

  it("ignores non-object input", () => {
    expect(sanitizePreferenceInput(null)).toEqual({});
    expect(sanitizePreferenceInput("badge")).toEqual({});
    expect(sanitizePreferenceInput([])).toEqual({});
  });
});

describe("published-content idempotency helpers", () => {
  it("builds a stable publish event key", () => {
    expect(publishEventKey("lesson", "abc-123")).toBe("lesson:publish:abc-123");
    expect(publishEventKey("quiz", "q1")).toBe("quiz:publish:q1");
    expect(publishEventKey("material", "m1")).toBe("material:publish:m1");
  });

  it("sanitizes unexpected kind characters", () => {
    expect(publishEventKey("Lesson Type!", "id/1")).toBe("lesson-type:publish:id/1");
  });

  it("detects TiDB duplicate-key errors", () => {
    expect(isDuplicateKeyError({ code: "ER_DUP_ENTRY" })).toBe(true);
    expect(isDuplicateKeyError({ errno: 1062 })).toBe(true);
    expect(isDuplicateKeyError({ message: "Duplicate entry 'x' for key 'PRIMARY'" })).toBe(true);
    expect(isDuplicateKeyError({ code: "ER_NO_SUCH_TABLE" })).toBe(false);
    expect(isDuplicateKeyError(null)).toBe(false);
  });
});
