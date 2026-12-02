import { describe, expect, it } from "vitest";

import { quizQuestionReadAloudText } from "@/lib/assessment/read-aloud";
import type { QuizAttemptQuestionDto } from "@/lib/student/dto";

function question(overrides: Partial<QuizAttemptQuestionDto>): QuizAttemptQuestionDto {
  return {
    id: "question-1",
    position: 1,
    prompt: "What do plants need to make food?",
    explanation: null,
    questionType: "short_answer",
    marks: 1,
    options: [],
    answerable: true,
    ...overrides,
  };
}

describe("quizQuestionReadAloudText", () => {
  it("reads multiple-choice prompts and visible options", () => {
    const text = quizQuestionReadAloudText(question({
      questionType: "mcq",
      options: [
        { id: "a", content: "Sunlight" },
        { id: "b", content: "Moonlight" },
      ],
    }));

    expect(text).toContain("Question: What do plants need to make food?");
    expect(text).toContain("Options: A. Sunlight. B. Moonlight");
  });

  it("never reads accepted answers for written-response questions", () => {
    const text = quizQuestionReadAloudText(question({
      questionType: "fill_blank",
      options: [{ id: "answer", content: "sunlight" }],
    }));

    expect(text).toBe("Question: What do plants need to make food?");
    expect(text).not.toContain("sunlight");
  });

  it("reads matching prompts and the shared visible answer choices", () => {
    const text = quizQuestionReadAloudText(question({
      questionType: "matching",
      matches: [
        { promptText: "Bird", choices: ["Nest", "Water"] },
        { promptText: "Fish", choices: ["Nest", "Water"] },
      ],
    }));

    expect(text).toContain("Items: 1. Bird. 2. Fish");
    expect(text).toContain("Answer options: A. Nest. B. Water");
  });
});
