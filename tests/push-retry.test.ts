import { describe, expect, it } from "vitest";

import {
  isPermanentPushFailure,
  PUSH_OUTBOX_MAX_ATTEMPTS,
  pushRetryDelayMs,
} from "@/lib/notifications/push-retry";

describe("push retry policy", () => {
  it("backs off exponentially in minutes, capped at one hour", () => {
    expect(pushRetryDelayMs(1)).toBe(60_000);
    expect(pushRetryDelayMs(2)).toBe(120_000);
    expect(pushRetryDelayMs(3)).toBe(240_000);
    expect(pushRetryDelayMs(6)).toBe(32 * 60_000);
    expect(pushRetryDelayMs(10)).toBe(60 * 60_000);
    expect(pushRetryDelayMs(1000)).toBe(60 * 60_000);
  });

  it("coerces invalid attempt counts to the first retry", () => {
    expect(pushRetryDelayMs(0)).toBe(60_000);
    expect(pushRetryDelayMs(-4)).toBe(60_000);
    expect(pushRetryDelayMs(Number.NaN)).toBe(60_000);
  });

  it("marks the row permanent after the attempt budget", () => {
    expect(isPermanentPushFailure(PUSH_OUTBOX_MAX_ATTEMPTS - 1)).toBe(false);
    expect(isPermanentPushFailure(PUSH_OUTBOX_MAX_ATTEMPTS)).toBe(true);
    expect(isPermanentPushFailure(PUSH_OUTBOX_MAX_ATTEMPTS + 1)).toBe(true);
  });
});
