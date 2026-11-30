import { NextResponse } from "next/server";
import { z } from "zod";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { developerFieldErrors } from "@/lib/validation/developer";
import { getDeveloperSettings, upsertDeveloperSetting } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const settingSchema = z
  .object({
    key: z.enum([
      "child_eligibility_policy",
      "support_email",
      "maintenance_message",
      "maintenance_mode",
    ]),
    value: z.string().max(20_000),
  })
  .superRefine((data, ctx) => {
    if (data.key === "maintenance_mode" && data.value !== "on" && data.value !== "off") {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: "Maintenance mode must be on or off.",
      });
    }
  });

export async function GET(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.settings.write");
    const guarded = await rateLimitGuard(request, "developer-settings", 300, 60 * 1000, context.user.id);
    if (guarded) return guarded;
    return NextResponse.json({ ok: true, ...(await getDeveloperSettings()) });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.settings.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-settings", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = settingSchema.safeParse(await readDeveloperJson(request));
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

    const setting = await upsertDeveloperSetting(parsed.data.key, parsed.data.value, context);
    return NextResponse.json({ ok: true, setting });
  } catch (error) {
    return authErrorResponse(error);
  }
}
