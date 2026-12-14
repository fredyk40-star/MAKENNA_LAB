import { describe, expect, it } from "vitest";

import {
  SELF_SIGNUP_GUARDIAN_DOMAIN,
  isSelfSignupGuardianEmail,
  selfSignupGuardianEmail,
  selfSignupLearningInterestsJson,
  selfSignupSchoolClass,
} from "@/lib/student-signup/link";

describe("selfSignupGuardianEmail", () => {
  it("builds a stable, non-public address from the Supabase account id", () => {
    const email = selfSignupGuardianEmail("7E6B1C2A-1111-4222-8333-123456789ABC");
    expect(email).toBe(`self-signup+7e6b1c2a-1111-4222-8333-123456789abc@${SELF_SIGNUP_GUARDIAN_DOMAIN}`);
  });

  it("strips unsafe characters and never returns an empty local part", () => {
    expect(selfSignupGuardianEmail("  !!  ")).toBe(
      `self-signup+unknown@${SELF_SIGNUP_GUARDIAN_DOMAIN}`,
    );
  });
});

describe("isSelfSignupGuardianEmail", () => {
  it("recognizes the reserved guardian domain without case or whitespace sensitivity", () => {
    expect(
      isSelfSignupGuardianEmail(` SELF-SIGNUP@${SELF_SIGNUP_GUARDIAN_DOMAIN.toUpperCase()} `),
    ).toBe(true);
  });

  it("does not match addresses on other domains or lookalike domains", () => {
    expect(isSelfSignupGuardianEmail("parent@example.com")).toBe(false);
    expect(isSelfSignupGuardianEmail("parent@students.makennalab.local.example.com")).toBe(false);
  });
});

describe("selfSignupLearningInterestsJson", () => {
  it("serialises the chosen interests as a JSON array", () => {
    expect(JSON.parse(selfSignupLearningInterestsJson(["science", "art"]))).toEqual([
      "science",
      "art",
    ]);
  });

  it("removes duplicates", () => {
    expect(JSON.parse(selfSignupLearningInterestsJson(["art", "art", "music"]))).toEqual([
      "art",
      "music",
    ]);
  });
});

describe("selfSignupSchoolClass", () => {
  it("prefers the resolved class name and falls back to the display label", () => {
    expect(selfSignupSchoolClass("Basic 4", "Basic 4A")).toBe("Basic 4A");
    expect(selfSignupSchoolClass("Basic 4", null)).toBe("Basic 4");
  });

  it("caps the label at the MySQL column length", () => {
    expect(selfSignupSchoolClass("x".repeat(200), null)).toHaveLength(80);
  });
});
