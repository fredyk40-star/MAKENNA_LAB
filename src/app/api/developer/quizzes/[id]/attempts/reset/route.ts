import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { recordAdminAudit } from "@/lib/developer/audit";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema } from "@/lib/validation/developer";
import { quizAttemptResetSchema } from "@/lib/validation/assessment";
import { resetQuizAttempts } from "@/services/assessment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * Deletes recorded attempts for a quiz so learners can retry and the question
 * set can be edited again. Omit `childId` to reset every learner.
 */
export async function POST(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-quiz-attempt-reset", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const parsed = quizAttemptResetSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const result = await resetQuizAttempts(parsedParams.data.id, parsed.data.childId);
    await recordAdminAudit(context, "developer.quiz.attempts.reset", "quiz", result.quizId, {
      childId: result.childId,
      attemptsDeleted: result.attemptsDeleted,
      answersDeleted: result.answersDeleted,
    });
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return authErrorResponse(error);
  }
}
