import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  CONSENT_POLICY_HASH,
  CONSENT_PURPOSES,
  hasCurrentParentConsent,
  PARENT_CONSENT_VERSION,
} from "@/lib/parent/consent";

const validConsent = {
  status: "granted",
  version: PARENT_CONSENT_VERSION,
  purposes: [...CONSENT_PURPOSES],
  policyHash: CONSENT_POLICY_HASH,
  grantedAt: new Date("2026-01-01T00:00:00Z"),
  revokedAt: null,
};

describe("hasCurrentParentConsent", () => {
  it("accepts a current, complete, unrevoked consent record", () => {
    expect(hasCurrentParentConsent(validConsent)).toBe(true);
  });

  it.each([
    ["pending", { status: "pending" }],
    ["outdated version", { version: "old-version" }],
    ["missing purpose", { purposes: ["learning_progress"] }],
    ["different policy", { policyHash: "0".repeat(64) }],
    ["not granted", { grantedAt: null }],
    ["revoked", { revokedAt: new Date("2026-02-01T00:00:00Z") }],
  ])("rejects consent that is %s", (_label, override) => {
    expect(hasCurrentParentConsent({ ...validConsent, ...override })).toBe(false);
  });
});
