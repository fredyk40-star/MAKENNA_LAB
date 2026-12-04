/**
 * Retry policy for failed push deliveries.
 *
 * Attempts use exponential backoff (2, 4, 8, 16 minutes…) capped at one hour.
 * After `PUSH_OUTBOX_MAX_ATTEMPTS` the row is marked permanently failed instead
 * of retrying forever.
 */

export const PUSH_OUTBOX_MAX_ATTEMPTS = 5;

export function pushRetryDelayMs(attempts: number): number {
  const safeAttempts = Number.isFinite(attempts) ? Math.max(1, Math.floor(attempts)) : 1;
  return Math.min(60, 2 ** (safeAttempts - 1)) * 60_000;
}

export function isPermanentPushFailure(attempts: number): boolean {
  return attempts >= PUSH_OUTBOX_MAX_ATTEMPTS;
}
