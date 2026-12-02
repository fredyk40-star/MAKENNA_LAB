import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { canonicalJson, generatedContentHash, generatedContentHashMatches } from "@/lib/ai/content-hash";
import { quizOutputSchema } from "@/lib/validation/ai";

describe("generatedContentHash", () => {
  it("ignores object key order at every level", () => {
    const stored = {
      title: "Fractions",
      explanations: [{ heading: "Halves", content: "One whole split in two." }],
      objectives: [{ text: "Name halves", indicatorText: "B4.1" }],
    };
    // TiDB/MySQL normalise JSON columns by reordering keys, so the row read
    // back from storage looks like this rather than the original order.
    const fromDatabase = {
      explanations: [{ content: "One whole split in two.", heading: "Halves" }],
      objectives: [{ indicatorText: "B4.1", text: "Name halves" }],
      title: "Fractions",
    };

    expect(generatedContentHash(fromDatabase)).toBe(generatedContentHash(stored));
  });

  it("still notices real content changes", () => {
    expect(generatedContentHash({ title: "Fractions" })).not.toBe(
      generatedContentHash({ title: "Decimals" }),
    );
  });

  it("preserves array order because it is meaningful", () => {
    expect(generatedContentHash([{ text: "first" }, { text: "second" }])).not.toBe(
      generatedContentHash([{ text: "second" }, { text: "first" }]),
    );
  });

  it("serialises arrays and undefined values like JSON.stringify", () => {
    expect(canonicalJson([{ b: undefined, a: 1 }, undefined])).toBe('[{"a":1},null]');
    expect(canonicalJson({ b: undefined, a: 1 })).toBe('{"a":1}');
  });

  it("returns a 64 character sha256 digest", () => {
    expect(generatedContentHash({ title: "Fractions" })).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe("generatedContentHashMatches", () => {
  const quiz = {
    summary: "A short summary of the quiz.",
    title: "Fractions quiz",
    questions: ["mcq", "true_false", "fill_blank", "matching", "short_answer"].map((type) => ({
      type,
      prompt: "What is one half of two?",
      correctAnswer: "One",
      explanation: "Two split into two equal parts is one.",
      marks: 1,
    })),
  };

  it("accepts a canonical fingerprint", () => {
    expect(generatedContentHashMatches("quiz", quiz, generatedContentHash(quiz))).toBe(true);
  });

  it("accepts the legacy schema-order fingerprint of unchanged content", () => {
    const legacy = createHash("sha256")
      .update(JSON.stringify(quizOutputSchema.parse(quiz)))
      .digest("hex");
    expect(generatedContentHashMatches("quiz", quiz, legacy)).toBe(true);
  });

  it("rejects a fingerprint that belongs to different content", () => {
    const legacy = createHash("sha256")
      .update(JSON.stringify(quizOutputSchema.parse(quiz)))
      .digest("hex");
    expect(generatedContentHashMatches("quiz", { ...quiz, title: "Decimals quiz" }, legacy)).toBe(false);
  });

  it("rejects missing hashes", () => {
    expect(generatedContentHashMatches("quiz", quiz, null)).toBe(false);
  });

  it("only falls back to schema order for known content types", () => {
    const legacy = createHash("sha256")
      .update(JSON.stringify(quizOutputSchema.parse(quiz)))
      .digest("hex");
    expect(generatedContentHashMatches("unknown", quiz, legacy)).toBe(false);
  });
});
