import { describe, expect, it } from "vitest";

import { normaliseAnswer } from "@/lib/assessment/normalize";

describe("normaliseAnswer", () => {
  it("ignores case and surrounding whitespace", () => {
    expect(normaliseAnswer("  Accra ")).toBe("accra");
    expect(normaliseAnswer("PHOTO SYNTHESIS")).toBe(normaliseAnswer("photo synthesis"));
  });

  it("normalizes compatible Unicode characters before comparing answers", () => {
    expect(normaliseAnswer("ＡＣＣＲＡ")).toBe(normaliseAnswer("accra"));
  });

  it("collapses repeated internal spaces", () => {
    expect(normaliseAnswer("River   Volta")).toBe("river volta");
  });

  it("removes common punctuation", () => {
    expect(normaliseAnswer("Accra.")).toBe("accra");
    expect(normaliseAnswer('"yes!"')).toBe("yes");
    expect(normaliseAnswer("a, b; c: d")).toBe("a b c d");
  });

  it("does not correct spelling", () => {
    expect(normaliseAnswer("Acccra")).not.toBe(normaliseAnswer("Accra"));
  });
});
