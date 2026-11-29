import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { lessonCreateSchema } from "@/lib/validation/curriculum";
import { createLesson } from "@/services/curriculum";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-lesson-builder", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = lessonCreateSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const lesson = await createLesson(parsed.data, context);
    return NextResponse.json({ ok: true, lesson }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
