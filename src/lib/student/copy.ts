/**
 * Learner-facing copy comes from seed data and developer edits, so fix the
 * recurring plural typo at render time as well as in stored rows.
 */
export function tidyLearnerCopy(value: string | null | undefined): string {
  if (!value) return "";
  return value.replace(/\bquizs\b/gi, "quizzes").replace(/\bquizes\b/gi, "quizzes");
}
