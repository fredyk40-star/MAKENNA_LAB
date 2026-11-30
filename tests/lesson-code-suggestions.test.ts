import { describe, expect, it } from "vitest";

import { nextCodeFromPattern } from "@/lib/developer/code-suggestions";

describe("nextCodeFromPattern", () => {
  it("increments a trailing number", () => {
    expect(nextCodeFromPattern("kg1-count-1-10", ["kg1-count-1-10"])).toBe("kg1-count-1-11");
  });

  it("preserves zero padding", () => {
    expect(nextCodeFromPattern("lesson-001", [])).toBe("lesson-002");
  });

  it("adds a sequence to a code without a number", () => {
    expect(nextCodeFromPattern("phonics-basics", [])).toBe("phonics-basics-2");
  });

  it("skips codes that already exist", () => {
    expect(
      nextCodeFromPattern("phonics-basics", ["phonics-basics-2", "phonics-basics-3"]),
    ).toBe("phonics-basics-4");
  });

  it("normalises a pattern into a valid code", () => {
    expect(nextCodeFromPattern("Counting 1–10", [])).toBe("counting-1-11");
  });

  it("keeps the result within the 60 character limit", () => {
    const result = nextCodeFromPattern(`${"a".repeat(70)}-10`, []);
    expect(result).toMatch(/^[a-z0-9-_]+$/);
    expect(result.length).toBeLessThanOrEqual(60);
  });
});
