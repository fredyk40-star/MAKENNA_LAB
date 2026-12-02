import { describe, expect, it } from "vitest";

import { nextCopyCode } from "@/lib/developer/quiz-copy";

describe("nextCopyCode", () => {
  it("adds a -copy suffix", () => {
    expect(nextCopyCode("maths-check", [])).toBe("maths-check-copy");
  });

  it("increments the suffix until the code is free", () => {
    expect(nextCopyCode("maths-check", ["maths-check-copy", "maths-check-copy-2"])).toBe(
      "maths-check-copy-3",
    );
  });

  it("sanitizes codes that would be invalid", () => {
    expect(nextCopyCode("  Maths Check!  ", [])).toBe("maths-check-copy");
    expect(nextCopyCode("-", [])).toBe("quiz-copy");
  });

  it("keeps the result within the 60 character column limit", () => {
    const code = nextCopyCode("a".repeat(80), []);
    expect(code.length).toBeLessThanOrEqual(60);
    expect(code.endsWith("-copy")).toBe(true);
  });

  it("does not reuse a code that differs only by case", () => {
    expect(nextCopyCode("Maths-Check", ["maths-check-copy"])).toBe("maths-check-copy-2");
  });
});
