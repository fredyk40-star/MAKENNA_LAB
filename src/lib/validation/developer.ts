import { z } from "zod";

import { notificationAttachmentsSchema } from "@/lib/notifications/attachments";
import { loginSchema, passwordRules } from "@/lib/validation/auth";

/**
 * Developer portal input schemas. Every endpoint parses untrusted input here
 * before touching the database.
 */
export const developerLoginSchema = loginSchema;

export const adminSetupSchema = z
  .object({
    token: z.string({ error: "Setup token is required." }).min(20).max(200),
    password: passwordRules,
    confirmPassword: z.string({ error: "Confirm the password." }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const mfaVerifySchema = z.object({
  challengeToken: z.string({ error: "MFA challenge is required." }).min(20).max(200),
  code: z
    .string({ error: "Enter your authenticator code." })
    .trim()
    .regex(/^\d{6}$|^[A-Z0-9]{10}$/, { error: "Enter a 6-digit code or a 10-character recovery code." }),
});

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(20),
  search: z.string().trim().max(200).default(""),
  filter: z.string().trim().max(100).default(""),
  sort: z.string().trim().max(100).default(""),
});

export const idParamSchema = z.object({ id: z.string().min(1).max(80) });

/** Bulk row selection posted by the developer tables. */
export const bulkIdsSchema = z.object({
  action: z.string().trim().min(1).max(40),
  ids: z.array(z.string().trim().min(1).max(80)).min(1).max(200),
});

export const statusActionSchema = z.object({
  status: z.enum(["active", "suspended", "paused", "inactive", "pending"]),
  reason: z.string().trim().max(500).optional(),
});

export const userRolesSchema = z.object({
  roleCodes: z
    .array(z.string().trim().min(1).max(100).regex(/^[a-z0-9._-]+$/))
    .min(1)
    .max(20),
});

export const deletionDecisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  note: z.string().trim().max(1000).optional(),
});

export const lessonWorkflowSchema = z.object({
  action: z.enum(["draft", "submit", "approve", "publish", "archive"]),
  note: z.string().trim().max(1000).optional(),
  /** Opt-in to family notifications for a publish action; defaults to false server-side. */
  notifyFamilies: z.boolean().optional(),
});

export const aiReviewSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  note: z.string().trim().max(1000).optional(),
});

export const mfaResolveSchema = z.object({
  note: z.string().trim().max(1000).optional(),
});

export const developerChildCreateSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  gender: z.enum(["male", "female", "other"]),
  age: z.coerce.number().int().min(3).max(18),
  classId: z.string().trim().min(1).max(80),
  parentName: z.string().trim().min(2).max(120),
  parentEmail: z.string().trim().email(),
});
export type DeveloperChildCreateInput = z.infer<typeof developerChildCreateSchema>;

export const developerManagedUserCreateSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(255)
      .pipe(z.email({ error: "Enter a valid email address." })),
    roleCodes: z
      .array(z.string().trim().min(1).max(100).regex(/^[a-z0-9._-]+$/))
      .min(1)
      .max(20),
    classIds: z.array(z.string().trim().min(1).max(80)).max(100).default([]),
    password: z.string().max(128).optional(),
    confirmPassword: z.string().max(128).optional(),
  })
  .superRefine((data, ctx) => {
    const roles = new Set(data.roleCodes);
    const superAdminOnly = roles.size === 1 && roles.has("super_admin");
    if (superAdminOnly) return;
    if (!data.password) {
      ctx.addIssue({ code: "custom", path: ["password"], message: "Password is required for this account type." });
      return;
    }
    const parsed = passwordRules.safeParse(data.password);
    if (!parsed.success) {
      ctx.addIssue({
        code: "custom",
        path: ["password"],
        message: parsed.error.issues[0]?.message ?? "Choose a stronger password.",
      });
    }
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "Passwords do not match." });
    }
  });
export type DeveloperManagedUserCreateInput = z.infer<typeof developerManagedUserCreateSchema>;

/** Developer-adjusted child details when approving a parent request. */
export const developerChildRequestApproveSchema = developerChildCreateSchema.pick({
  fullName: true,
  gender: true,
  age: true,
  classId: true,
});
export type DeveloperChildRequestApproveInput = z.infer<typeof developerChildRequestApproveSchema>;

export const developerChildRequestRejectSchema = z.object({
  note: z.string().trim().max(1000).optional(),
});
export type DeveloperChildRequestRejectInput = z.infer<typeof developerChildRequestRejectSchema>;

/** Empty optional text fields arrive from the composer as ""; treat them as absent. */
function emptyTextToUndefined(value: unknown) {
  return typeof value === "string" && value.trim() === "" ? undefined : value;
}

const broadcastCtaUrlSchema = z.preprocess(
  emptyTextToUndefined,
  z
    .string()
    .trim()
    .max(2048)
    .refine((value) => {
      if (value.startsWith("/") && !value.startsWith("//")) return true;
      try {
        return new URL(value).protocol === "https:";
      } catch {
        return false;
      }
    }, "Use an in-app path or secure HTTPS link.")
    .optional(),
);

/**
 * Developer notification broadcast. The composer always posts the CTA and user
 * ID fields, so a blank value must mean "none" rather than fail validation.
 */
export const broadcastNotificationSchema = z.object({
  title: z.string().trim().min(1).max(150),
  body: z.string().trim().max(20_000).optional(),
  type: z.string().trim().min(1).max(40).optional(),
  userId: z.preprocess(
    emptyTextToUndefined,
    z.string().trim().min(1).max(80).optional(),
  ),
  audience: z.enum(["all_active_parents", "all_active_students", "all_families"]).optional(),
  attachments: notificationAttachmentsSchema.optional(),
  sendEmail: z.boolean().optional(),
  includeLearnerFamilies: z.boolean().optional(),
  ctaLabel: z.preprocess(
    emptyTextToUndefined,
    z.string().trim().min(1).max(40).optional(),
  ),
  ctaUrl: broadcastCtaUrlSchema,
});

export function developerFieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map((part) => String(part)).join(".") || "form";
    if (!result[key]) {
      result[key] = issue.message;
    }
  }
  return result;
}
