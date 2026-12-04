import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema } from "@/lib/validation/developer";
import { lessonCurriculumUpdateSchema } from "@/lib/validation/curriculum";
import { getLessonCurriculum, updateLessonCurriculum } from "@/services/curriculum";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    await requireDeveloperApi(request, "developer.content.read");
    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const result = await getLessonCurriculum(parsedParams.data.id);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-lesson-curriculum", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const parsed = lessonCurriculumUpdateSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const result = await updateLessonCurriculum(parsedParams.data.id, parsed.data, context);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return authErrorResponse(error);
  }
}
