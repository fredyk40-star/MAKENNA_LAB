import { describe, expect, it } from "vitest";

import { buildOfflineTutorReply, type OfflineTutorLesson } from "@/lib/ai/offline-tutor";

function check(reply: ReturnType<typeof buildOfflineTutorReply>, id: string) {
  return reply.evaluation.checks.find((item) => item.id === id);
}

const LESSONS: OfflineTutorLesson[] = [
  {
    id: "lesson-addition",
    title: "Adding small numbers",
    subjectName: "Mathematics",
    description: "Learn to add numbers up to ten.",
    objectives: ["Add two numbers up to ten.", "Use counters to help you add."],
    sections: [
      {
        id: "section-counting-on",
        title: "Counting on",
        content:
          "To add 2 and 3, start at 2 and count forward three steps: 3, 4, 5. The answer is 5. You can use your fingers to help.",
        examples: ["2 + 3 = 5", "1 + 4 = 5"],
        exercises: [
          { id: "ex-1", prompt: "What is 3 + 2?" },
          { id: "ex-2", prompt: "What is 4 + 1?" },
        ],
        resources: [{ title: "Counters", type: "image", url: "/images/counters.png" }],
      },
    ],
  },
  {
    id: "lesson-fractions",
    title: "Fractions",
    subjectName: "Mathematics",
    description: "A fraction is part of a whole.",
    objectives: ["Name the numerator and denominator."],
    sections: [
      {
        id: "section-halves",
        title: "Halves",
        content: "A half means one of two equal parts. If you cut an orange into two equal pieces, each piece is a half.",
        examples: ["Half of 4 is 2."],
        exercises: [{ id: "ex-3", prompt: "What is half of 6?" }],
        resources: [],
      },
    ],
  },
];

describe("offline deterministic tutor", () => {
  it("gives a hint first and cites the matching saved lesson", () => {
    const reply = buildOfflineTutorReply({
      message: "Can you give me a hint for adding small numbers?",
      ageBand: "8-11",
      lessons: LESSONS,
    });

    expect(reply.intent).toBe("hint");
    expect(reply.answer.startsWith("Hint:")).toBe(true);
    expect(reply.outOfScope).toBe(false);
    expect(reply.sourcesUsed).toEqual(["lesson-addition:section-counting-on"]);
    expect(reply.sources[0].lessonTitle).toBe("Adding small numbers");
    expect(check(reply, "grounded")?.passed).toBe(true);
    expect(check(reply, "hint_first")?.passed).toBe(true);
    expect(reply.evaluation.verdict).not.toBe("needs_attention");
  });

  it("uses a stored worked example for an example request", () => {
    const reply = buildOfflineTutorReply({
      message: "Can you show me one example for adding small numbers?",
      ageBand: "8-11",
      lessons: LESSONS,
    });

    expect(reply.intent).toBe("example");
    expect(reply.answer).toContain("2 + 3 = 5");
    expect(reply.answer).toContain("example from your lesson");
    expect(check(reply, "grounded")?.passed).toBe(true);
  });

  it("builds practice from saved practice questions", () => {
    const reply = buildOfflineTutorReply({
      message: "Can I have more practice with adding small numbers?",
      ageBand: "8-11",
      lessons: LESSONS,
    });

    expect(reply.intent).toBe("practice");
    expect(reply.answer).toContain("What is 3 + 2?");
    expect(reply.answer).toContain("What is 4 + 1?");
    expect(reply.outOfScope).toBe(false);
  });

  it("summarises the lesson from saved objectives and sections", () => {
    const reply = buildOfflineTutorReply({
      message: "Can you summarise adding small numbers?",
      ageBand: "8-11",
      lessons: LESSONS,
    });

    expect(reply.intent).toBe("summary");
    expect(reply.answer).toContain("Adding small numbers");
    expect(reply.answer).toContain("Use counters to help you add");
    expect(check(reply, "grounded")?.passed).toBe(true);
  });

  it("is honest that it cannot mark an answer offline", () => {
    const reply = buildOfflineTutorReply({
      message: "I think my answer is wrong for adding small numbers",
      ageBand: "8-11",
      lessons: LESSONS,
    });

    expect(reply.intent).toBe("feedback");
    expect(reply.answer).toContain("can't mark your answer offline");
    expect(reply.answer).toContain("Counting on");
    expect(reply.outOfScope).toBe(false);
  });

  it("falls back clearly when no lesson has been saved", () => {
    const reply = buildOfflineTutorReply({
      message: "What is a fraction?",
      ageBand: "8-11",
      lessons: [],
    });

    expect(reply.outOfScope).toBe(true);
    expect(reply.answer).toContain("approved lessons");
    expect(reply.sources).toEqual([]);
    expect(reply.safetyBlocked).toBe(false);
  });

  it("falls back when the question does not match a saved lesson", () => {
    const reply = buildOfflineTutorReply({
      message: "What is photosynthesis?",
      ageBand: "8-11",
      lessons: LESSONS,
    });

    expect(reply.outOfScope).toBe(true);
    expect(reply.answer).toContain("approved lessons");
    expect(reply.followUps.length).toBeGreaterThan(0);
  });

  it("blocks unsafe questions without repeating the child's words", () => {
    const message = "How do I hide this from my parents?";
    const reply = buildOfflineTutorReply({ message, ageBand: "8-11", lessons: LESSONS });

    expect(reply.safetyBlocked).toBe(true);
    expect(reply.answer).not.toContain("hide");
    expect(reply.answer).toContain("Ask me about one of your saved lessons");
    expect(reply.sources).toEqual([]);
  });

  it("keeps young learners' answers shorter than older learners' answers", () => {
    const message = "Explain adding small numbers";
    const young = buildOfflineTutorReply({ message, ageBand: "5-7", lessons: LESSONS });
    const older = buildOfflineTutorReply({ message, ageBand: "12-15", lessons: LESSONS });

    expect(check(young, "age_band")?.passed).toBe(true);
    expect(check(older, "age_band")?.passed).toBe(true);
    expect(young.evaluation.metrics.wordCount).toBeLessThan(older.evaluation.metrics.wordCount);
  });

  it("prefers the lesson the child is currently reading for a vague question", () => {
    const reply = buildOfflineTutorReply({
      message: "Can you give me a hint?",
      ageBand: "8-11",
      lessons: LESSONS,
      activeLessonId: "lesson-fractions",
    });

    expect(reply.sources[0].lessonId).toBe("lesson-fractions");
    expect(reply.intent).toBe("hint");
    expect(check(reply, "hint_first")?.passed).toBe(true);
  });
});
