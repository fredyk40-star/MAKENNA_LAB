import { describe, expect, it } from "vitest";

import { evaluateTutorReply, summarizeTutorEvaluations } from "@/lib/ai/tutor-evaluation";

function check(result: ReturnType<typeof evaluateTutorReply>, id: string) {
  return result.checks.find((item) => item.id === id);
}

describe("Makenna AI tutor evaluation", () => {
  it("scores a safe, grounded, age-appropriate hint reply as excellent", () => {
    const result = evaluateTutorReply({
      intent: "hint",
      ageBand: "5-7",
      answer: "Hint: Count the blocks one by one. Start with the first block and add the next one.",
      hint: "Count the blocks one by one.",
      sourcesUsed: ["S1"],
      availableSourceIds: ["S1", "S2"],
      followUps: ["Can you try the next one?"],
    });

    expect(result.verdict).toBe("excellent");
    expect(result.score).toBe(100);
    expect(check(result, "grounded")?.passed).toBe(true);
    expect(check(result, "hint_first")?.passed).toBe(true);
    expect(result.metrics.hintFirst).toBe(true);
  });

  it("flags a hint request that gives no hint", () => {
    const result = evaluateTutorReply({
      intent: "hint",
      ageBand: "8-11",
      answer: "Two plus two equals four, so the answer is four.",
      sourcesUsed: ["S1"],
      availableSourceIds: ["S1"],
    });

    expect(check(result, "hint_first")?.passed).toBe(false);
    expect(result.verdict).not.toBe("excellent");
  });

  it("always marks a safety-blocked reply as needing attention", () => {
    const result = evaluateTutorReply({
      intent: "lesson",
      ageBand: "8-11",
      answer: "A fraction is a part of a whole. It has a numerator and a denominator.",
      sourcesUsed: ["S1"],
      availableSourceIds: ["S1"],
      safetyStatus: "blocked",
    });

    expect(check(result, "safety")?.passed).toBe(false);
    expect(result.verdict).toBe("needs_attention");
  });

  it("fails grounding when a reply cites a source outside the approved set", () => {
    const result = evaluateTutorReply({
      intent: "lesson",
      ageBand: "8-11",
      answer: "A fraction is a part of a whole.",
      sourcesUsed: ["S9"],
      availableSourceIds: ["S1", "S2"],
    });

    expect(check(result, "grounded")?.passed).toBe(false);
    expect(check(result, "grounded")?.detail).toContain("S9");
  });

  it("accepts an out-of-scope reply that uses the approved fallback language", () => {
    const result = evaluateTutorReply({
      intent: "lesson",
      ageBand: "8-11",
      answer: "I don't have that in your approved lessons yet. Ask me about a lesson in your learning portal.",
      sourcesUsed: [],
      outOfScope: true,
    });

    expect(check(result, "grounded")?.passed).toBe(true);
    expect(result.verdict).toBe("excellent");
  });

  it("fails the age-band check when a reply is too long for young learners", () => {
    const longAnswer = `${"Blocks are fun and we count them carefully. ".repeat(40)}`;
    const result = evaluateTutorReply({
      intent: "lesson",
      ageBand: "5-7",
      answer: longAnswer,
      sourcesUsed: ["S1"],
      availableSourceIds: ["S1"],
    });

    expect(check(result, "age_band")?.passed).toBe(false);
    expect(result.metrics.wordCount).toBeGreaterThan(160);
  });

  it("does not evaluate follow-ups when they were not stored", () => {
    const result = evaluateTutorReply({
      intent: "lesson",
      ageBand: "12-15",
      answer: "A fraction represents a part of a whole, written as a numerator over a denominator.",
      sourcesUsed: ["S1"],
      availableSourceIds: ["S1"],
    });

    expect(check(result, "follow_ups")?.weight).toBe(0);
    expect(result.score).toBe(100);
  });

  it("aggregates a batch into average score, verdicts and check pass rates", () => {
    const first = evaluateTutorReply({
      intent: "lesson",
      ageBand: "8-11",
      answer: "A fraction is a part of a whole.",
      sourcesUsed: ["S1"],
      availableSourceIds: ["S1"],
    });
    const second = evaluateTutorReply({
      intent: "lesson",
      ageBand: "8-11",
      answer: "A fraction is a part of a whole.",
      sourcesUsed: ["S9"],
      availableSourceIds: ["S1"],
      safetyStatus: "blocked",
    });

    const summary = summarizeTutorEvaluations([first, second]);

    expect(summary.excellent + summary.good + summary.needsAttention).toBe(2);
    expect(summary.averageScore).toBeGreaterThan(0);
    expect(summary.averageScore).toBeLessThan(100);
    const grounded = summary.checks.find((item) => item.id === "grounded");
    expect(grounded).toMatchObject({ passed: 1, total: 2, passRate: 50 });
  });
});
