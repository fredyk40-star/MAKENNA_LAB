import { z } from "zod";

/** Validation for teacher classroom operations. */

export const classAssignmentSchema = z.object({
  lessonId: z.string().trim().min(1).max(36),
  note: z.string().trim().max(200).optional(),
  dueAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Use a valid due date." })
    .refine((value) => !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime()), {
      message: "Use a valid due date.",
    })
    .optional(),
});

export const quizAssignmentSchema = z.object({
  quizId: z.string().trim().min(1).max(36),
  note: z.string().trim().max(200).optional(),
  dueAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Use a valid due date." })
    .refine((value) => !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime()), {
      message: "Use a valid due date.",
    })
    .optional(),
});

export type ClassAssignmentInput = z.infer<typeof classAssignmentSchema>;
export type QuizAssignmentInput = z.infer<typeof quizAssignmentSchema>;
