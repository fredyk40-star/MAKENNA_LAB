import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { recordAdminAudit } from "@/lib/developer/audit";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema } from "@/lib/validation/developer";
import { quizTaxonomyUpdateSchema } from "@/lib/validation/assessment";
import { getQuizTaxonomy, updateQuizTaxonomy } from "@/services/assessment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    await requireDeveloperApi(request, "developer.content.read");
    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const quiz = await getQuizTaxonomy(parsedParams.data.id);
    return NextResponse.json({ ok: true, quiz });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-quiz-curriculum", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const parsed = quizTaxonomyUpdateSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const quiz = await updateQuizTaxonomy(parsedParams.data.id, parsed.data);
    await recordAdminAudit(context, "developer.quiz.curriculum.update", "quiz", quiz.id, {
      curriculumSubjectId: quiz.curriculumSubjectId,
      curriculumTopicId: quiz.curriculumTopicId,
      curriculumTopicType: quiz.curriculumTopicType,
    });
    return NextResponse.json({ ok: true, quiz });
  } catch (error) {
    return authErrorResponse(error);
  }
}
