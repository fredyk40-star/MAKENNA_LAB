import { normaliseAnswer } from "@/lib/assessment/normalize";

export type LessonExerciseForGrading = {
  id: string;
  expectedAnswer: string | null;
};

export type LessonExerciseResponse = {
  exerciseId: string;
  response: string;
};

export type LessonExerciseFeedback = {
  exerciseId: string;
  state: "missing" | "correct" | "incorrect" | "ungraded";
};

export function gradeLessonExercises(
  exercises: LessonExerciseForGrading[],
  responses: LessonExerciseResponse[],
): {
  canComplete: boolean;
  xpEligible: boolean;
  feedback: LessonExerciseFeedback[];
} {
  const exerciseIds = new Set(exercises.map((exercise) => exercise.id));
  const responseById = new Map(responses.map((response) => [response.exerciseId, response.response]));
  const hasUnknownExercise = responses.some((response) => !exerciseIds.has(response.exerciseId));
  const feedback = exercises.map(({ id, expectedAnswer }) => {
    const response = responseById.get(id);
    if (!response?.trim()) return { exerciseId: id, state: "missing" as const };
    if (!expectedAnswer?.trim()) return { exerciseId: id, state: "ungraded" as const };

    const acceptedAnswers = expectedAnswer
      .split("|")
      .map(normaliseAnswer)
      .filter(Boolean);
    return {
      exerciseId: id,
      state: acceptedAnswers.includes(normaliseAnswer(response)) ? "correct" as const : "incorrect" as const,
    };
  });
  const canComplete = !hasUnknownExercise
    && feedback.every(({ state }) => state === "correct" || state === "ungraded");
  const xpEligible = exercises.length > 0
    && feedback.length === exercises.length
    && feedback.every(({ state }) => state === "correct");

  return { canComplete, xpEligible, feedback };
}
