/** Shared lifecycle rules for server-owned quiz attempts. */

/** Seconds of clock skew allowed after a time limit before an attempt is late. */
export const ATTEMPT_GRACE_SECONDS = 10;

/** How long a submission may stay in "grading" before another attempt can retry. */
export const STALE_CLAIM_SECONDS = 120;

export function isAttemptExpired(
  startedAt: Date,
  timeLimitSeconds: number | null,
  now: Date = new Date(),
): boolean {
  if (!timeLimitSeconds || timeLimitSeconds <= 0) return false;
  return now.getTime() - startedAt.getTime() > (timeLimitSeconds + ATTEMPT_GRACE_SECONDS) * 1000;
}

/** Statuses that consume a child's attempt allowance. */
export const LIMIT_STATUSES = ["completed"] as const;

/** Statuses that trigger a cooldown; abandoned attempts do not. */
export const COOLDOWN_STATUSES = ["completed", "in_progress", "grading"] as const;

export function attemptCountsTowardLimit(status: string): boolean {
  return (LIMIT_STATUSES as readonly string[]).includes(status);
}

export function attemptCountsTowardCooldown(status: string): boolean {
  return (COOLDOWN_STATUSES as readonly string[]).includes(status);
}

/** A grading claim older than the threshold is treated as abandoned. */
export function isStaleClaim(updatedAt: Date, now: Date = new Date()): boolean {
  return now.getTime() - updatedAt.getTime() > STALE_CLAIM_SECONDS * 1000;
}
