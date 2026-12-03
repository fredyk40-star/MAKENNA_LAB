import { describe, expect, it } from "vitest";

import {
  getLetterClassification,
  isLetterMastered,
  LETTER_MASTERY_FLAGS,
  LETTER_MASTERY_REQUIRED_FLAGS,
  LETTER_MASTERY_STAGES,
} from "@/lib/child/letter-mastery";
import { getLetterStickerExamples } from "@/lib/child/letter-stickers";
import { scoreTraceMasks } from "@/lib/child/tracing-score";

describe("letter mastery progression", () => {
  it("does not mistake existing game progress for letter mastery", () => {
    expect(isLetterMastered(4)).toBe(false);
    expect(isLetterMastered(LETTER_MASTERY_REQUIRED_FLAGS)).toBe(true);
  });

  it("uses explicit stages and treats Y as a sometimes-vowel", () => {
    expect(LETTER_MASTERY_STAGES).toHaveLength(7);
    expect(getLetterClassification("A")).toBe("vowel");
    expect(getLetterClassification("B")).toBe("consonant");
    expect(getLetterClassification("Y")).toBe("sometimes-vowel");
    expect(Object.values(LETTER_MASTERY_FLAGS).reduce((flags, value) => flags | value, 0))
      .toBe(LETTER_MASTERY_REQUIRED_FLAGS);
  });

  it("provides at least ten unique sticker examples for every letter", () => {
    for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
      const examples = getLetterStickerExamples(letter);
      expect(examples.length, letter).toBeGreaterThanOrEqual(10);
      expect(new Set(examples.map(({ word }) => word.toLowerCase())).size, letter).toBe(examples.length);
    }
  });

  it("only uses database sticker words that begin with the current letter", () => {
    const examples = getLetterStickerExamples("B", [
      { word: "banana" },
      { word: "apple" },
    ]);

    expect(examples[0]?.word).toBe("banana");
    expect(examples.some(({ word }) => word === "apple")).toBe(false);
    expect(examples).toHaveLength(10);
  });
});

describe("trace alignment scoring", () => {
  it("rewards strokes that cover and align with the guide", () => {
    const guide = new Uint8Array(100 * 100);
    const drawing = new Uint8Array(100 * 100);
    for (let x = 20; x <= 80; x += 1) {
      guide[50 * 100 + x] = 1;
      drawing[50 * 100 + x] = 1;
    }

    expect(scoreTraceMasks(guide, drawing, 100, 100)).toBeGreaterThanOrEqual(95);
  });

  it("rejects empty or off-guide marks and validates mask dimensions", () => {
    const guide = new Uint8Array(100 * 100);
    const drawing = new Uint8Array(100 * 100);
    for (let x = 20; x <= 80; x += 1) {
      guide[50 * 100 + x] = 1;
      drawing[10 * 100 + x] = 1;
    }

    expect(scoreTraceMasks(guide, drawing, 100, 100)).toBe(0);
    expect(() => scoreTraceMasks(guide, drawing, 99, 100)).toThrow(RangeError);
  });
});
