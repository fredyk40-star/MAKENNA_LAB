import { describe, expect, it } from "vitest";

import {
  nextSectionPosition,
  parseLessonBuilderNumbers,
  parseLessonDraftJson,
} from "@/lib/developer/lesson-form";

const numbers = {
  minAge: "5",
  maxAge: "15",
  difficulty: "1",
  estimatedMinutes: "15",
  xpReward: "20",
  sortOrder: "0",
};

describe("parseLessonBuilderNumbers", () => {
  it("converts the default builder values", () => {
    const result = parseLessonBuilderNumbers(numbers);
    expect(result).toEqual({
      ok: true,
      values: {
        minAge: 5,
        maxAge: 15,
        difficulty: 1,
        estimatedMinutes: 15,
        xpReward: 20,
        sortOrder: 0,
      },
    });
  });

  it("rejects blank numeric fields", () => {
    const result = parseLessonBuilderNumbers({ ...numbers, difficulty: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.difficulty).toMatch(/enter/i);
  });

  it("rejects values outside the server range", () => {
    const result = parseLessonBuilderNumbers({ ...numbers, estimatedMinutes: "241" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.estimatedMinutes).toContain("1 and 240");
  });

  it("rejects decimals and non-numbers", () => {
    const decimal = parseLessonBuilderNumbers({ ...numbers, xpReward: "1.5" });
    const text = parseLessonBuilderNumbers({ ...numbers, sortOrder: "first" });
    expect(decimal.ok).toBe(false);
    expect(text.ok).toBe(false);
    if (!decimal.ok) expect(decimal.errors.xpReward).toMatch(/whole number/i);
    if (!text.ok) expect(text.errors.sortOrder).toMatch(/number/i);
  });

  it("rejects a maximum age below the minimum age", () => {
    const result = parseLessonBuilderNumbers({ ...numbers, minAge: "15", maxAge: "8" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.maxAge).toMatch(/cannot be lower/i);
  });
});

describe("parseLessonDraftJson", () => {
  it("normalises a valid AI draft", () => {
    const result = parseLessonDraftJson(JSON.stringify({
      title: "Fractions",
      description: "Halves and quarters",
      minAge: 6,
      maxAge: 9,
      difficulty: 2,
      estimatedMinutes: 20,
      sections: [
        {
          title: "Halves",
          content: "Split one whole into two equal parts.",
          examples: ["Half a pizza"],
          resources: [{ type: "image", url: "https://example.com/half.png", title: "Halves" }],
          exercises: [{ prompt: "What is half of 10?" }],
        },
      ],
    }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.title).toBe("Fractions");
      expect(result.draft.sections[0].position).toBe(1);
      expect(result.draft.sections[0].resources[0].type).toBe("image");
      expect(result.draft.sections[0].exercises[0].prompt).toBe("What is half of 10?");
    }
  });

  it("accepts pipe-delimited resources and exercises", () => {
    const result = parseLessonDraftJson(JSON.stringify({
      title: "Counting",
      sections: [{
        title: "Count to five",
        resources: ["text|https://example.com/count|Counting notes"],
        exercises: ["Count to three|1, 2, 3"],
      }],
    }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.sections[0].resources[0].title).toBe("Counting notes");
      expect(result.draft.sections[0].exercises[0].expectedAnswer).toBe("1, 2, 3");
    }
  });

  it("rejects invalid JSON, missing titles and empty sections", () => {
    expect(parseLessonDraftJson("{").ok).toBe(false);
    expect(parseLessonDraftJson(JSON.stringify({ sections: [{ title: "One" }] })).ok).toBe(false);
    expect(parseLessonDraftJson(JSON.stringify({ title: "Counting", sections: [] })).ok).toBe(false);
  });

  it("drops unsafe resource URLs instead of loading them", () => {
    const result = parseLessonDraftJson(JSON.stringify({
      title: "Safety",
      sections: [{
        title: "Links",
        resources: [
          { type: "text", url: "javascript:alert(1)" },
          { type: "text", url: "/internal/path" },
        ],
      }],
    }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.sections[0].resources).toEqual([{ type: "text", url: "/internal/path" }]);
    }
  });
});

describe("nextSectionPosition", () => {
  it("returns one after the highest position", () => {
    expect(nextSectionPosition([])).toBe(1);
    expect(nextSectionPosition([{ position: 1 }, { position: 3 }])).toBe(4);
  });

  it("ignores non-numeric positions", () => {
    expect(nextSectionPosition([{ position: 2 }, { position: Number.NaN }])).toBe(3);
  });
});
