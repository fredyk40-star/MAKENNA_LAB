import { describe, expect, it } from "vitest";

import {
  ATTEMPT_GRACE_SECONDS,
  attemptCountsTowardCooldown,
  attemptCountsTowardLimit,
  isAttemptExpired,
  isStaleClaim,
} from "@/lib/assessment/attempt";

const startedAt = new Date("2026-01-01T10:00:00.000Z");

describe("attempt lifecycle helpers", () => {
  it("never expires an untimed attempt", () => {
    const later = new Date(startedAt.getTime() + 24 * 60 * 60 * 1000);
    expect(isAttemptExpired(startedAt, null, later)).toBe(false);
    expect(isAttemptExpired(startedAt, 0, later)).toBe(false);
  });

  it("allows a grace period before an attempt is considered expired", () => {
    const beforeGrace = new Date(startedAt.getTime() + (300 + ATTEMPT_GRACE_SECONDS) * 1000);
    const afterGrace = new Date(startedAt.getTime() + (300 + ATTEMPT_GRACE_SECONDS) * 1000 + 1);

    expect(isAttemptExpired(startedAt, 300, beforeGrace)).toBe(false);
    expect(isAttemptExpired(startedAt, 300, afterGrace)).toBe(true);
  });

  it("only counts completed attempts toward the attempt limit", () => {
    expect(attemptCountsTowardLimit("completed")).toBe(true);
    for (const status of ["in_progress", "grading", "expired"]) {
      expect(attemptCountsTowardLimit(status)).toBe(false);
    }
  });

  it("counts active and completed attempts toward a cooldown", () => {
    for (const status of ["completed", "in_progress", "grading"]) {
      expect(attemptCountsTowardCooldown(status)).toBe(true);
    }
    expect(attemptCountsTowardCooldown("expired")).toBe(false);
  });

  it("treats only old grading claims as stale", () => {
    const updatedAt = new Date("2026-01-01T10:00:00.000Z");
    expect(isStaleClaim(updatedAt, new Date(updatedAt.getTime() + 60_000))).toBe(false);
    expect(isStaleClaim(updatedAt, new Date(updatedAt.getTime() + 121_000))).toBe(true);
  });
});
