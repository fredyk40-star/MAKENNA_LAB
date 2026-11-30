import { NextResponse } from "next/server";
import { z } from "zod";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { developerFieldErrors } from "@/lib/validation/developer";
import { getDatabaseResetPreview, resetDatabase } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resetSchema = z.object({
  confirmation: z.string().min(1).max(80),
});

export async function GET(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.settings.write");
    const guarded = await rateLimitGuard(request, "developer-database-reset", 120, 60 * 1000, context.user.id);
    if (guarded) return guarded;
    return NextResponse.json({ ok: true, ...(await getDatabaseResetPreview()) });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.settings.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-database-reset", 3, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = resetSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "validation_error",
            message: "Type RESET DATABASE to confirm the wipe.",
            fields: developerFieldErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const result = await resetDatabase(context, parsed.data.confirmation);
    return NextResponse.json(result);
  } catch (error) {
    return authErrorResponse(error);
  }
}
