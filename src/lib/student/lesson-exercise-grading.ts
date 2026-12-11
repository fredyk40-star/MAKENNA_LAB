import { normaliseAnswer } from "@/lib/assessment/normalize";

export type LessonExerciseForGrading = {
  id: string;
  expectedAnswer: string | null;
  exerciseType?: "single" | "multi" | "order";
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
  const feedback = exercises.map(({ id, expectedAnswer, exerciseType }) => {
    const response = responseById.get(id);
    if (!response?.trim()) return { exerciseId: id, state: "missing" as const };
    if (!expectedAnswer?.trim()) return { exerciseId: id, state: "ungraded" as const };

    const type = exerciseType ?? "single";
    const accepted = expectedAnswer.split("|").map(normaliseAnswer).filter(Boolean);
    const given = response.split("|").map(normaliseAnswer).filter(Boolean);

    let correct = false;
    if (type === "multi") {
      correct =
        accepted.length > 0 &&
        accepted.length === given.length &&
        accepted.every((item) => given.includes(item));
    } else if (type === "order") {
      correct =
        accepted.length > 0 &&
        accepted.length === given.length &&
        accepted.every((item, index) => item === given[index]);
    } else {
      correct = accepted.includes(normaliseAnswer(response));
    }
    return {
      exerciseId: id,
      state: correct ? ("correct" as const) : ("incorrect" as const),
    };
  });
  const canComplete = !hasUnknownExercise
    && feedback.every(({ state }) => state === "correct" || state === "ungraded");
  const xpEligible = exercises.length > 0
    && feedback.length === exercises.length
    && feedback.every(({ state }) => state === "correct");

  return { canComplete, xpEligible, feedback };
}
