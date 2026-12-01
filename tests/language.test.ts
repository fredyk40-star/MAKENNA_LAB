import { describe, expect, it } from "vitest";

import { applyLessonTranslation, isLanguageCode, speechLocale } from "@/lib/learning/language";
import type { LessonTranslations } from "@/lib/db/schema/learning";

const sections = [
  { id: "s1", title: "Fractions", content: "A fraction is part of a whole." },
  { id: "s2", title: "Practice", content: "Count the parts." },
];

const translations: LessonTranslations = {
  twi: {
    title: "Nkyɛmu",
    description: "Sua nkyɛmu ho ade.",
    sections: {
      s1: { title: "Nkyɛmu", content: "Nkyɛmu yɛ biribi fa." },
    },
  },
};

describe("applyLessonTranslation", () => {
  it("returns English untouched", () => {
    const result = applyLessonTranslation({
      language: "en",
      translations,
      title: "Fractions",
      description: null,
      sections,
    });
    expect(result.title).toBe("Fractions");
    expect(result.sections).toEqual(sections);
  });

  it("overlays translated fields but keeps untranslated English", () => {
    const result = applyLessonTranslation({
      language: "twi",
      translations,
      title: "Fractions",
      description: null,
      sections,
    });
    expect(result.title).toBe("Nkyɛmu");
    expect(result.description).toBe("Sua nkyɛmu ho ade.");
    expect(result.sections[0]!.title).toBe("Nkyɛmu");
    // s2 has no copy, so it must fall back section by section.
    expect(result.sections[1]).toEqual(sections[1]);
  });

  it("falls back to English when the language is missing or the field is blank", () => {
    const result = applyLessonTranslation({
      language: "ga",
      translations: { ga: { title: "   " } },
      title: "Fractions",
      description: "Part of a whole.",
      sections,
    });
    expect(result.title).toBe("Fractions");
    expect(result.description).toBe("Part of a whole.");
  });

  it("handles missing translations entirely", () => {
    const result = applyLessonTranslation({
      language: "ewe",
      translations: null,
      title: "Fractions",
      description: null,
      sections,
    });
    expect(result.title).toBe("Fractions");
  });
});

describe("language helpers", () => {
  it("accepts only supported codes", () => {
    expect(isLanguageCode("twi")).toBe(true);
    expect(isLanguageCode("dag")).toBe(true);
    expect(isLanguageCode("fr")).toBe(false);
    expect(isLanguageCode(null)).toBe(false);
  });

  it("maps every language to a speech locale", () => {
    expect(speechLocale("en")).toBe("en-GB");
    expect(speechLocale("twi")).toBe("ak-GH");
    expect(speechLocale("dag")).toBe("dag-GH");
    expect(speechLocale("unknown")).toBe("en-GB");
  });
});
