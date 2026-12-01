import { z } from "zod";

import { pinSafetyError } from "@/lib/parent/pin-rules";

/** Same field-error shape used by the auth forms. */
export { fieldErrors } from "@/lib/validation/auth";

/** Validation for parent portal operations. All untrusted input passes here. */

const dateOfBirth = z
  .string({ error: "Date of birth is required." })
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Use a valid date of birth." })
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, { error: "Use a valid date of birth." })
  .refine((value) => value <= new Date().toISOString().slice(0, 10), {
    error: "Date of birth cannot be in the future.",
  });

const firstName = z
  .string({ error: "First name is required." })
  .trim()
  .min(1, { error: "Enter the child's first name." })
  .max(80);

const lastName = z.string().trim().max(80).optional();

const schoolClass = z
  .string({ error: "School class is required." })
  .trim()
  .min(1, { error: "Enter the child's school class." })
  .max(80);

export const LEARNING_INTERESTS = [
  "science", "maths", "reading", "creative-writing", "art",
  "music", "coding", "history", "sports", "nature",
] as const;

const learningInterests = z
  .array(z.enum(LEARNING_INTERESTS))
  .min(1, { error: "Choose at least one learning interest." })
  .max(5, { error: "Choose no more than five interests." });

export const AVATAR_IDS = ["emerald", "indigo", "amber", "rose", "cyan", "violet"] as const;

const avatarId = z.enum(AVATAR_IDS);

const pin = z
  .string({ error: "PIN is required." })
  .regex(/^\d{4,6}$/, { error: "PIN must be 4 to 6 digits." });

const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/, {
    error: "Username must be 3–24 letters, numbers or underscores.",
  })
  .optional();

export const languageCode = z.enum(["en", "twi", "ga", "ewe", "dag", "ha"]);

const classId = z.string().trim().max(36).optional();

const leaderboardOptIn = z.boolean().optional();

export const childProfileSchema = z.object({
  firstName,
  lastName,
  dateOfBirth,
  schoolClass,
  classId,
  language: languageCode.optional(),
  leaderboardOptIn,
  learningInterests,
  avatarId,
});

export const childCreateSchema = childProfileSchema.extend({
  username,
  pin,
  confirmPin: z.string({ error: "Confirm the PIN." }),
  consent: z.literal(true, {
    error: "You must accept the child data consent before creating a profile.",
  }),
}).refine((data) => data.pin === data.confirmPin, {
  error: "PINs do not match.",
  path: ["confirmPin"],
}).refine((data) => pinSafetyError(data.pin, data.dateOfBirth) === null, {
  error: "Choose a PIN that is not derived from the birth date or an obvious sequence.",
  path: ["pin"],
});

export const childUpdateSchema = childProfileSchema.extend({
  pin: pin.optional(),
  confirmPin: z.string().optional(),
}).superRefine((data, context) => {
  if (!data.pin) return;
  if (data.pin !== data.confirmPin) {
    context.addIssue({
      code: "custom",
      path: ["confirmPin"],
      message: "PINs do not match.",
    });
    return;
  }
  const safetyError = pinSafetyError(data.pin, data.dateOfBirth);
  if (safetyError) {
    context.addIssue({
      code: "custom",
      path: ["pin"],
      message: safetyError,
    });
  }
});

export type ChildCreateInput = z.infer<typeof childCreateSchema>;
export type ChildProfileInput = z.infer<typeof childProfileSchema>;
export type ChildUpdateInput = z.infer<typeof childUpdateSchema>;

export const childPinResetSchema = z.object({
  pin,
  confirmPin: z.string({ error: "Confirm the PIN." }),
}).refine((data) => data.pin === data.confirmPin, {
  error: "PINs do not match.",
  path: ["confirmPin"],
});
export type ChildPinResetInput = z.infer<typeof childPinResetSchema>;

export const childStatusSchema = z.object({
  status: z.enum(["active", "paused"]),
});
export type ChildStatusInput = z.infer<typeof childStatusSchema>;

export const childPreferencesSchema = z.object({
  language: languageCode.optional(),
  leaderboardOptIn: z.boolean().optional(),
});

export type ChildPreferencesInput = z.infer<typeof childPreferencesSchema>;

export const childPermissionsSchema = z.object({
  aiTutorEnabled: z.boolean(),
  lessonsEnabled: z.boolean(),
  quizzesEnabled: z.boolean(),
  gamesEnabled: z.boolean(),
});
export type ChildPermissionsInput = z.infer<typeof childPermissionsSchema>;

export const notificationReadSchema = z.object({
  id: z.string().min(1),
});

export const consentActionSchema = z.object({
  action: z.enum(["grant", "revoke"]),
});
export type ConsentActionInput = z.infer<typeof consentActionSchema>;

export const childDeletionRequestSchema = z.object({
  reason: z
    .string({ error: "A reason is required." })
    .trim()
    .min(10, { error: "Please explain your request in at least 10 characters." })
    .max(1000),
});

/**
 * Parent-submitted request for a customized child portal account. Name, email
 * and consent come from the signed-in parent profile, never from the form.
 */
export const childAccountRequestSchema = z.object({
  fullName: z
    .string({ error: "Enter the child's full name." })
    .trim()
    .min(2, { error: "Enter the child's full name." })
    .max(120),
  gender: z.enum(["male", "female", "other"], {
    error: "Choose a gender.",
  }),
  age: z.coerce
    .number({ error: "Enter the child's age." })
    .int({ error: "Age must be a whole number." })
    .min(3, { error: "Age must be between 3 and 18." })
    .max(18, { error: "Age must be between 3 and 18." }),
  classId: z.string({ error: "Choose a class." }).trim().min(1, { error: "Choose a class." }).max(36),
});
export type ChildAccountRequestInput = z.infer<typeof childAccountRequestSchema>;
