import { describe, expect, it } from "vitest";

import { gradeLessonExercises } from "../src/lib/student/lesson-exercise-grading";
import { lessonCompleteSchema } from "../src/lib/validation/student";

describe("lesson exercise grading", () => {
  it("accepts normalized answers and pipe-separated alternatives", () => {
    const result = gradeLessonExercises(
      [
        { id: "one", expectedAnswer: "Accra|Kumasi" },
        { id: "two", expectedAnswer: "water cycle" },
      ],
      [
        { exerciseId: "one", response: "  KUMASI. " },
        { exerciseId: "two", response: "Water   cycle!" },
      ],
    );

    expect(result).toEqual({
      canComplete: true,
      xpEligible: true,
      feedback: [
        { exerciseId: "one", state: "correct" },
        { exerciseId: "two", state: "correct" },
      ],
    });
  });

  it("does not allow incomplete, incorrect, or unknown exercise answers to earn XP", () => {
    const exercises = [{ id: "one", expectedAnswer: "Accra" }];

    expect(gradeLessonExercises(exercises, []).canComplete).toBe(false);
    expect(gradeLessonExercises(exercises, [{ exerciseId: "one", response: "Tamale" }])).toMatchObject({
      canComplete: false,
      xpEligible: false,
      feedback: [{ exerciseId: "one", state: "incorrect" }],
    });
    expect(gradeLessonExercises(exercises, [
      { exerciseId: "one", response: "Accra" },
      { exerciseId: "other", response: "ignored" },
    ]).canComplete).toBe(false);
  });

  it("allows completion without XP when exercises have no answer key", () => {
    expect(gradeLessonExercises(
      [{ id: "one", expectedAnswer: null }],
      [{ exerciseId: "one", response: "A thoughtful response" }],
    )).toMatchObject({
      canComplete: true,
      xpEligible: false,
      feedback: [{ exerciseId: "one", state: "ungraded" }],
    });
  });

  it("does not award completion XP to lessons with no exercises", () => {
    expect(gradeLessonExercises([], [])).toEqual({
      canComplete: true,
      xpEligible: false,
      feedback: [],
    });
  });

  it("accepts unique exercise responses and rejects duplicate response IDs", () => {
    const exerciseId = "550e8400-e29b-41d4-a716-446655440000";
    expect(lessonCompleteSchema.safeParse({
      progressPercent: 100,
      exerciseAnswers: [{ exerciseId, response: "answer" }],
    }).success).toBe(true);
    expect(lessonCompleteSchema.safeParse({
      progressPercent: 100,
      exerciseAnswers: [
        { exerciseId, response: "first" },
        { exerciseId, response: "second" },
      ],
    }).success).toBe(false);
  });
});
