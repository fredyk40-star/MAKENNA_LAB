import { z } from "zod";

import { isCommonPassword } from "@/lib/security/password-strength";

/**
 * Authentication input schemas.
 *
 * Every server endpoint parses untrusted input through one of these schemas
 * before any database or email work happens.
 */

const email = z
  .string({ error: "Enter a valid email address." })
  .trim()
  .toLowerCase()
  .max(255, { error: "Email must be 255 characters or fewer." })
  .pipe(z.email({ error: "Enter a valid email address." }));

export const passwordRules = z
  .string({ error: "Password is required." })
  .min(12, { error: "Password must be at least 12 characters long." })
  .max(128, { error: "Password must be 128 characters or fewer." })
  .regex(/[a-z]/, { error: "Password must include a lowercase letter." })
  .regex(/[A-Z]/, { error: "Password must include an uppercase letter." })
  .regex(/[0-9]/, { error: "Password must include a number." })
  .regex(/[^A-Za-z0-9]/, { error: "Password must include a special character." })
  .refine((value) => !isCommonPassword(value), {
    error: "This password is too common. Choose a more unique password.",
  });

const confirmPassword = z.string({ error: "Confirm the password." });

export const registrationSchema = z
  .object({
    fullName: z
      .string({ error: "Parent full name is required." })
      .trim()
      .min(2, { error: "Enter the parent's full name." })
      .max(120, { error: "Full name must be 120 characters or fewer." }),
    email,
    password: passwordRules,
    confirmPassword,
    acceptTerms: z.literal(true, {
      error: "You must accept the terms of service.",
    }),
    guardianConfirmation: z.literal(true, {
      error: "Confirm that you are the child's parent or legal guardian.",
    }),
    privacyConsent: z.literal(true, {
      error: "Privacy consent is required to create an account.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type RegistrationInput = z.infer<typeof registrationSchema>;

export const loginSchema = z.object({
  email,
  password: z.string({ error: "Password is required." }).min(1).max(128),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const emailSchema = z.object({ email });

export const verificationSchema = z.object({
  token: z.string({ error: "Verification token is required." }).min(20).max(200),
});

export const resetPasswordSchema = z
  .object({
    token: z.string({ error: "Reset token is required." }).min(20).max(200),
    password: passwordRules,
    confirmPassword,
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const deletionRequestSchema = z.object({
  reason: z
    .string({ error: "A reason is required." })
    .trim()
    .min(10, { error: "Please explain your request in at least 10 characters." })
    .max(1000, { error: "Reason must be 1000 characters or fewer." }),
  confirmPassword: z.string({ error: "Confirm your password." }).min(1).max(128),
});

export const childProfileSchema = z.object({
  firstName: z
    .string({ error: "First name is required." })
    .trim()
    .min(1)
    .max(80),
  lastName: z.string().trim().max(80).optional(),
  ageYears: z.number({ error: "Age is required." }).int().min(5).max(15),
  avatarColor: z
    .enum(["emerald", "indigo", "amber", "rose", "cyan", "violet"])
    .default("emerald"),
});

export type ChildProfileInput = z.infer<typeof childProfileSchema>;

export const childCodeLoginSchema = z.object({
  username: z
    .string({ error: "Child ID is required." })
    .trim()
    .toLowerCase()
    .regex(/^kid-\d{6}$/, { error: "Use the child ID shown in the email." }),
  pin: z
    .string({ error: "PIN is required." })
    .regex(/^\d{8}$/, { error: "PIN must be 8 digits." }),
});
export type ChildCodeLoginInput = z.infer<typeof childCodeLoginSchema>;

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!result[key]) {
      result[key] = issue.message;
    }
  }
  return result;
}
