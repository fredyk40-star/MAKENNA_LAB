import { describe, expect, it } from "vitest";

import { childCreateSchema, childPreferencesSchema } from "@/lib/validation/parent";
import { classAssignmentSchema } from "@/lib/validation/teacher";

const baseChild = {
  firstName: "Ama",
  dateOfBirth: "2016-05-01",
  schoolClass: "Basic 4",
  learningInterests: ["maths"],
  avatarId: "emerald",
  pin: "4816",
  confirmPin: "4816",
  consent: true,
};

describe("childCreateSchema", () => {
  it("accepts a complete profile", () => {
    expect(childCreateSchema.safeParse(baseChild).success).toBe(true);
  });

  it("rejects mismatched PINs", () => {
    const result = childCreateSchema.safeParse({ ...baseChild, confirmPin: "9999" });
    expect(result.success).toBe(false);
  });

  it("rejects a PIN derived from the birth date", () => {
    const result = childCreateSchema.safeParse({ ...baseChild, pin: "0105", confirmPin: "0105" });
    expect(result.success).toBe(false);
  });

  it("requires explicit consent", () => {
    const result = childCreateSchema.safeParse({ ...baseChild, consent: false });
    expect(result.success).toBe(false);
  });

  it("limits learning interests to five", () => {
    const result = childCreateSchema.safeParse({
      ...baseChild,
      learningInterests: ["maths", "science", "reading", "art", "music", "coding"],
    });
    expect(result.success).toBe(false);
  });

  it("accepts a supported language and optional class link", () => {
    const result = childCreateSchema.safeParse({ ...baseChild, language: "twi", classId: "class-1" });
    expect(result.success).toBe(true);
  });
});

describe("childPreferencesSchema", () => {
  it("rejects an unsupported language", () => {
    expect(childPreferencesSchema.safeParse({ language: "fr" }).success).toBe(false);
  });

  it("accepts a participation toggle", () => {
    expect(childPreferencesSchema.safeParse({ leaderboardOptIn: true }).success).toBe(true);
  });
});

describe("classAssignmentSchema", () => {
  it("accepts a lesson with an ISO due date", () => {
    expect(classAssignmentSchema.safeParse({ lessonId: "lesson-1", dueAt: "2026-12-01" }).success).toBe(true);
  });

  it("rejects a malformed due date", () => {
    expect(classAssignmentSchema.safeParse({ lessonId: "lesson-1", dueAt: "01/12/2026" }).success).toBe(false);
  });

  it("requires a lesson id", () => {
    expect(classAssignmentSchema.safeParse({ lessonId: "" }).success).toBe(false);
  });
});
