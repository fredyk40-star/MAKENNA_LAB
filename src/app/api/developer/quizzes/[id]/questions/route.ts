import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { recordAdminAudit } from "@/lib/developer/audit";
import { requireDeveloperApi } from "@/lib/developer/context";
import { quizQuestionsUpdateSchema } from "@/lib/validation/assessment";
import { getQuizQuestionsForDeveloper, replaceQuizQuestions } from "@/services/assessment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** Returns the quiz metadata and questions used by the developer editor. */
export async function GET(request: Request, { params }: Context) {
  try {
    await requireDeveloperApi(request, "developer.content.read");
    const { id } = await params;
    const result = await getQuizQuestionsForDeveloper(id);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return authErrorResponse(error);
  }
}

/** Replaces every question on a quiz before its first recorded attempt. */
export async function PUT(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-quiz-questions-write", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const { id } = await params;
    const parsed = quizQuestionsUpdateSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const result = await replaceQuizQuestions(id, parsed.data.questions);
    await recordAdminAudit(context, "developer.quiz.questions.replace", "quiz", id, {
      questionCount: parsed.data.questions.length,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return authErrorResponse(error);
  }
}
