import { describe, expect, it } from "vitest";

import { isStaleVapidKeyVersion } from "@/lib/notifications/vapid";

describe("VAPID key rotation", () => {
  it("flags a subscription created with a different key", () => {
    expect(isStaleVapidKeyVersion("oldfingerprint", "newfingerprint")).toBe(true);
  });

  it("keeps a subscription created with the current key", () => {
    expect(isStaleVapidKeyVersion("samefingerprint", "samefingerprint")).toBe(false);
  });

  it("treats missing values as unknown rather than stale", () => {
    expect(isStaleVapidKeyVersion(null, "current")).toBe(false);
    expect(isStaleVapidKeyVersion("stored", null)).toBe(false);
    expect(isStaleVapidKeyVersion(undefined, undefined)).toBe(false);
  });
});
