import { z } from "zod";

export { fieldErrors } from "@/lib/validation/auth";

/** Validation for student login and learning actions. */

export const studentLoginSchema = z.object({
  username: z
    .string({ error: "Username is required." })
    .trim()
    .toLowerCase()
    .min(3, { error: "Username must be at least 3 characters." })
    .max(24, { error: "Username must be at most 24 characters." })
    .regex(/^[a-z0-9_]+$/, { error: "Use letters, numbers and underscores only." }),
  pin: z
    .string({ error: "PIN is required." })
    .regex(/^\d{4,6}$/, { error: "PIN must be 4 to 6 digits." }),
});
export type StudentLoginInput = z.infer<typeof studentLoginSchema>;

export const lessonCompleteSchema = z.object({
  progressPercent: z.number().int().min(1).max(100).default(100),
  exerciseAnswers: z.array(
    z.object({
      // Lesson exercise IDs are varchar(36): seeded catalog lessons use
      // readable keys (ex-art-059-1), so they are not always UUIDs.
      exerciseId: z.string().trim().min(1).max(36),
      response: z.string().trim().max(2000),
    }),
  ).max(500).default([]).superRefine((answers, context) => {
    const ids = new Set<string>();
    answers.forEach((answer, index) => {
      if (ids.has(answer.exerciseId)) {
        context.addIssue({
          code: "custom",
          path: [index, "exerciseId"],
          message: "Each exercise can only be answered once.",
        });
      }
      ids.add(answer.exerciseId);
    });
  }),
});
export type LessonCompleteInput = z.infer<typeof lessonCompleteSchema>;

export const lessonExerciseCheckSchema = z.object({
  exerciseId: z.string().trim().min(1).max(36),
  response: z.string().trim().max(2000),
});
export type LessonExerciseCheckInput = z.infer<typeof lessonExerciseCheckSchema>;

export const quizAttemptSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        optionId: z.string().min(1).optional(),
        responseText: z.string().trim().max(2000).optional(),
        responseData: z.record(z.string(), z.string()).optional(),
      }),
    )
    .min(1, { error: "Answer at least one question." }),
});
export type QuizAttemptInput = z.infer<typeof quizAttemptSchema>;

export const gameScoreSchema = z.object({
  sessionId: z.string().min(1),
  answers: z
    .array(
      z.object({
        itemId: z.string().min(1),
        response: z.union([z.string().trim().max(1000), z.array(z.string().trim().max(1000)).max(20)]),
      }),
    )
    .max(100)
    .default([]),
});
export type GameScoreInput = z.infer<typeof gameScoreSchema>;

export const aiTutorSchema = z.object({
  message: z.string().trim().min(1, { error: "Type a question for your tutor." }).max(2000),
  conversationId: z.string().min(1).optional(),
});
export type AiTutorInput = z.infer<typeof aiTutorSchema>;
