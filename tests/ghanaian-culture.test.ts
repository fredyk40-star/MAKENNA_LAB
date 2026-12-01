import { describe, expect, it } from "vitest";

import {
  ADINKRA_STORIES,
  GHANAIAN_LANGUAGE_CODES,
  GHANAIAN_LANGUAGE_PHRASES,
} from "@/constants/ghanaian-culture";
import { isLanguageCode, speechLocale } from "@/lib/learning/language";

describe("Ghanaian language and culture content", () => {
  it("provides a morning greeting and thank-you phrase for each requested language", () => {
    for (const code of GHANAIAN_LANGUAGE_CODES) {
      const phrases = GHANAIAN_LANGUAGE_PHRASES[code];
      expect(phrases.some((phrase) => phrase.id === "morning" && phrase.local.length > 0)).toBe(true);
      expect(phrases.some((phrase) => phrase.id === "thanks" && phrase.local.length > 0)).toBe(true);
    }

    expect(GHANAIAN_LANGUAGE_CODES).toEqual(["twi", "ga", "ewe", "dag"]);
  });

  it("includes the requested Adinkra learning stories", () => {
    expect(ADINKRA_STORIES.map((story) => story.name)).toEqual(["Sankofa", "Dwennimmen"]);
    expect(ADINKRA_STORIES.every((story) => story.meaning.length > 0 && story.question.length > 0)).toBe(true);
  });

  it("recognizes Dagbani for child language preferences and read-aloud", () => {
    expect(isLanguageCode("dag")).toBe(true);
    expect(speechLocale("dag")).toBe("dag-GH");
  });
});
