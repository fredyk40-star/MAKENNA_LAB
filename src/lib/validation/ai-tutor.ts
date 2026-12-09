import { z } from "zod";

/** Phase 10: student tutor request, structured output and developer limits. */

const text = (min: number, max: number) => z.string().trim().min(min).max(max);

export const tutorMessageSchema = z.object({
  message: text(1, 2000),
  conversationId: z.string().min(1).optional(),
});
export type AiTutorMessageInput = z.infer<typeof tutorMessageSchema>;

export const tutorResetSchema = z.object({
  conversationId: z.string().min(1).optional(),
});
export type AiTutorResetInput = z.infer<typeof tutorResetSchema>;

export const tutorOutputSchema = z.object({
  answer: text(1, 4000),
  hint: text(0, 1200).optional(),
  sourcesUsed: z.array(z.string().min(1).max(40)).max(3),
  followUps: z.array(text(3, 200)).max(3),
  outOfScope: z.boolean(),
});
export type TutorOutput = z.infer<typeof tutorOutputSchema>;

export const tutorAccessSchema = z.object({
  enabled: z.boolean(),
});
export type TutorAccessInput = z.infer<typeof tutorAccessSchema>;
export const tutorConfigUpdateSchema = z.object({
  hourlyMessageLimit: z.number().int().min(1).max(500),
  dailyMessageLimit: z.number().int().min(1).max(2000),
  dailyTokenLimit: z.number().int().min(1000).max(10_000_000),
  maxHistoryMessages: z.number().int().min(2).max(20),
  retentionDays: z.number().int().min(1).max(365),
  maxConversationMessages: z.number().int().min(10).max(500),
});
export type TutorConfigInput = z.infer<typeof tutorConfigUpdateSchema>;
