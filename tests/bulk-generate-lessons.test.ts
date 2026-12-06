import { describe, expect, it } from "vitest";

import { bulkGenerateLessonsSchema } from "@/lib/validation/ai";

describe("bulkGenerateLessonsSchema", () => {
  it("accepts at least one subject id", () => {
    expect(bulkGenerateLessonsSchema.safeParse({ subjectIds: ["subject-1"] }).success).toBe(true);
  });

  it("accepts up to twenty subject ids", () => {
    expect(bulkGenerateLessonsSchema.safeParse({ subjectIds: Array.from({ length: 20 }, (_, index) => `subject-${index + 1}`) }).success).toBe(true);
  });

  it("rejects an empty subject list", () => {
    expect(bulkGenerateLessonsSchema.safeParse({ subjectIds: [] }).success).toBe(false);
  });

  it("accepts an explicit generate-for-all request", () => {
    expect(bulkGenerateLessonsSchema.safeParse({ all: true }).success).toBe(true);
  });

  it("accepts a subject list together with the all flag", () => {
    expect(bulkGenerateLessonsSchema.safeParse({ all: true, subjectIds: ["subject-1"] }).success).toBe(true);
  });

  it("rejects more than twenty subject ids", () => {
    expect(bulkGenerateLessonsSchema.safeParse({ subjectIds: Array.from({ length: 21 }, (_, index) => `subject-${index + 1}`) }).success).toBe(false);
  });

  it("rejects blank or oversized ids", () => {
    expect(bulkGenerateLessonsSchema.safeParse({ subjectIds: ["  "] }).success).toBe(false);
    expect(bulkGenerateLessonsSchema.safeParse({ subjectIds: ["x".repeat(37)] }).success).toBe(false);
  });
});
