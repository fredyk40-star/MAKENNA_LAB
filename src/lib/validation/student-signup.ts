import { z } from "zod";

import { isLanguageCode } from "@/lib/learning/language";
import { pinSafetyError } from "@/lib/parent/pin-rules";
import { normalizeDateOfBirth } from "@/lib/student-signup/date";
import { AVATAR_IDS, LEARNING_INTERESTS } from "@/lib/validation/parent";

/** Validation for the student self-signup form. Every field is untrusted. */

const email = z
  .string({ error: "Enter a valid email address." })
  .trim()
  .toLowerCase()
  .max(255, { error: "Email must be 255 characters or fewer." })
  .pipe(z.email({ error: "Enter a valid email address." }));

const firstName = z
  .string({ error: "First name is required." })
  .trim()
  .min(1, { error: "Enter your first name." })
  .max(80);

const lastName = z
  .string()
  .trim()
  .max(80)
  .optional()
  .transform((value) => value?.trim() || null);

const schoolClass = z
  .string({ error: "Choose your school class." })
  .trim()
  .min(1, { error: "Choose your school class." })
  .max(80);

const optionalId = z
  .string()
  .trim()
  .max(36)
  .nullable()
  .optional()
  .transform((value) => value || null);

const optionalLabel = z
  .string()
  .trim()
  .max(120)
  .nullable()
  .optional()
  .transform((value) => value || null);

export const studentSignupSchema = z
  .object({
    firstName,
    lastName,
    email,
    dateOfBirth: z
      .string({ error: "Date of birth is required." })
      .trim()
      .min(8, { error: "Use the format mm/dd/yyyy." })
      .refine((value) => normalizeDateOfBirth(value) !== null, {
        error: "Enter a real date of birth in mm/dd/yyyy format.",
      })
      .transform((value) => normalizeDateOfBirth(value)!),
    schoolClass,
    schoolClassId: optionalId,
    teacherClassId: optionalId,
    teacherClassName: optionalLabel,
    learningLanguage: z
      .string({ error: "Choose a learning language." })
      .trim()
      .refine(isLanguageCode, { error: "Choose a supported learning language." }),
    learningInterests: z
      .array(z.enum(LEARNING_INTERESTS))
      .min(1, { error: "Choose at least one learning interest." })
      .max(5, { error: "Choose no more than five interests." }),
    avatarId: z.enum(AVATAR_IDS, { error: "Choose an avatar." }),
    pin: z
      .string({ error: "Create a PIN." })
      .regex(/^\d{4,6}$/, { error: "PIN must be 4 to 6 digits." }),
    confirmPin: z.string({ error: "Confirm your PIN." }),
    consent: z.literal(true, {
      error: "You must accept the learning data consent before creating an account.",
    }),
  })
  .refine((data) => data.pin === data.confirmPin, {
    error: "PINs do not match.",
    path: ["confirmPin"],
  })
  .refine((data) => pinSafetyError(data.pin, data.dateOfBirth) === null, {
    error: "Choose a PIN that is not derived from your birth date or an obvious sequence.",
    path: ["pin"],
  });

export type StudentSignupInput = z.infer<typeof studentSignupSchema> & {
  referralCode?: string | null;
};

export const studentSignupReferralSchema = z
  .string()
  .trim()
  .max(24)
  .regex(/^[A-Za-z0-9_-]+$/, { error: "Invalid invite code." })
  .optional()
  .nullable()
  .transform((value) => value?.trim() || null);

export const studentSignupEmailSchema = z.object({ email });

export type StudentSignupEmailInput = z.infer<typeof studentSignupEmailSchema>;

export { fieldErrors } from "@/lib/validation/auth";
