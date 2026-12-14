import { NextResponse } from "next/server";
import { z } from "zod";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { developerFieldErrors } from "@/lib/validation/developer";
import { readDeveloperJson } from "@/lib/developer/api";
import { broadcastNotification } from "@/services/developer-admin";
import { notificationAttachmentsSchema } from "@/lib/notifications/attachments";

const ctaUrlSchema = z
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
  }, "Use an in-app path or secure HTTPS link.");

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const broadcastSchema = z.object({
  title: z.string().trim().min(1).max(150),
  body: z.string().trim().max(20_000).optional(),
  type: z.string().trim().min(1).max(40).optional(),
  userId: z.string().trim().min(1).max(80).optional(),
  audience: z.enum(["all_active_parents", "all_active_students", "all_families"]).optional(),
  attachments: notificationAttachmentsSchema.optional(),
  sendEmail: z.boolean().optional(),
  includeLearnerFamilies: z.boolean().optional(),
  ctaLabel: z.string().trim().min(1).max(40).optional(),
  ctaUrl: ctaUrlSchema.optional(),
});

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.notifications.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-notification-broadcast", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = broadcastSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "validation_error",
            message: "Check the highlighted fields.",
            fields: developerFieldErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const result = await broadcastNotification(parsed.data, context);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return authErrorResponse(error);
  }
}
