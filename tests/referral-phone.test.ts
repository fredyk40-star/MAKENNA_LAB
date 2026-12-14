import { describe, expect, it } from "vitest";

import { isValidReferralPhone, normalizeReferralPhone } from "@/lib/student/referrals";

describe("normalizeReferralPhone", () => {
  it("converts a local Ghana number to E.164", () => {
    expect(normalizeReferralPhone("0241234567")).toBe("+233241234567");
  });

  it("accepts spaces and punctuation in the entered value", () => {
    expect(normalizeReferralPhone("024 123 4567")).toBe("+233241234567");
    expect(normalizeReferralPhone("(024) 123-4567")).toBe("+233241234567");
  });

  it("accepts a 233 country code with or without a plus", () => {
    expect(normalizeReferralPhone("233241234567")).toBe("+233241234567");
    expect(normalizeReferralPhone("+233241234567")).toBe("+233241234567");
  });

  it("accepts other international numbers", () => {
    expect(normalizeReferralPhone("+447700900123")).toBe("+447700900123");
  });

  it("rejects incomplete or malformed numbers", () => {
    expect(normalizeReferralPhone("")).toBeNull();
    expect(normalizeReferralPhone("02412345")).toBeNull();
    expect(normalizeReferralPhone("1234567890")).toBeNull();
    expect(normalizeReferralPhone("+1234567890123456")).toBeNull();
  });
});

describe("isValidReferralPhone", () => {
  it("matches the normalizer", () => {
    expect(isValidReferralPhone("0241234567")).toBe(true);
    expect(isValidReferralPhone("02412345")).toBe(false);
  });
});
