import { describe, expect, it } from "vitest";

import { ALL_PHONEMES, INITIAL_BLENDS } from "../src/constants/phonemes";

describe("phonics learning data", () => {
  it("contains 44 uniquely identified phonemes with examples", () => {
    expect(ALL_PHONEMES).toHaveLength(44);
    expect(new Set(ALL_PHONEMES.map((phoneme) => phoneme.id)).size).toBe(44);
    expect(ALL_PHONEMES.every((phoneme) => phoneme.examples.length > 0)).toBe(true);
  });

  it("contains unique initial blends with examples", () => {
    expect(new Set(INITIAL_BLENDS.map(({ blend }) => blend)).size).toBe(INITIAL_BLENDS.length);
    expect(INITIAL_BLENDS.every(({ examples }) => examples.length > 0)).toBe(true);
  });
});
