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
});
export type LessonCompleteInput = z.infer<typeof lessonCompleteSchema>;

export const quizAttemptSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        optionId: z.string().min(1),
      }),
    )
    .min(1, { error: "Answer at least one question." }),
});
export type QuizAttemptInput = z.infer<typeof quizAttemptSchema>;

export const gameScoreSchema = z.object({
  score: z.number().int().min(0).max(100000),
});
export type GameScoreInput = z.infer<typeof gameScoreSchema>;

export const aiTutorSchema = z.object({
  message: z.string().trim().min(1, { error: "Type a question for your tutor." }).max(2000),
  conversationId: z.string().min(1).optional(),
});
export type AiTutorInput = z.infer<typeof aiTutorSchema>;
