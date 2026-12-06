import { describe, expect, it } from "vitest";

import { parseQuizBuilderNumbers } from "@/lib/developer/quiz-builder-form";
import { quizAttemptResetSchema } from "@/lib/validation/assessment";

const baseFields = {
  timeLimitSeconds: "300",
  passingScore: "60",
  xpReward: "30",
  difficulty: "1",
  minAge: "5",
  maxAge: "15",
  sortOrder: "0",
  maxAttempts: "0",
  cooldownMinutes: "0",
};

describe("parseQuizBuilderNumbers", () => {
  it("converts the default builder values", () => {
    const result = parseQuizBuilderNumbers(baseFields);
    expect(result).toEqual({
      ok: true,
      values: {
        timeLimitSeconds: 300,
        passingScore: 60,
        xpReward: 30,
        difficulty: 1,
        minAge: 5,
        maxAge: 15,
        sortOrder: 0,
        maxAttempts: 0,
        cooldownMinutes: 0,
      },
    });
  });

  it("treats a blank time limit as no limit", () => {
    const result = parseQuizBuilderNumbers({ ...baseFields, timeLimitSeconds: "" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.values.timeLimitSeconds).toBeNull();
  });

  it("accepts decimal passing scores", () => {
    const result = parseQuizBuilderNumbers({ ...baseFields, passingScore: "62.5" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.values.passingScore).toBe(62.5);
  });

  it("rejects a blank required field", () => {
    const result = parseQuizBuilderNumbers({ ...baseFields, difficulty: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.difficulty).toMatch(/enter/i);
  });

  it("rejects values outside the server range", () => {
    const result = parseQuizBuilderNumbers({ ...baseFields, maxAttempts: "51" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.maxAttempts).toContain("0 and 50");
  });

  it("rejects decimals for integer fields and invalid numbers", () => {
    const decimal = parseQuizBuilderNumbers({ ...baseFields, difficulty: "2.5" });
    const text = parseQuizBuilderNumbers({ ...baseFields, xpReward: "many" });
    expect(decimal.ok).toBe(false);
    expect(text.ok).toBe(false);
    if (!decimal.ok) expect(decimal.errors.difficulty).toMatch(/whole number/i);
    if (!text.ok) expect(text.errors.xpReward).toMatch(/whole number/i);
  });

  it("rejects a maximum age below the minimum age", () => {
    const result = parseQuizBuilderNumbers({ ...baseFields, minAge: "15", maxAge: "8" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.maxAge).toMatch(/cannot be lower/i);
  });
});

describe("quizAttemptResetSchema", () => {
  it("accepts an all-learners reset with an empty body", () => {
    expect(quizAttemptResetSchema.safeParse({}).success).toBe(true);
  });

  it("accepts a single learner id and rejects a blank id", () => {
    expect(quizAttemptResetSchema.safeParse({ childId: "child-1" }).success).toBe(true);
    expect(quizAttemptResetSchema.safeParse({ childId: "  " }).success).toBe(false);
  });
});
