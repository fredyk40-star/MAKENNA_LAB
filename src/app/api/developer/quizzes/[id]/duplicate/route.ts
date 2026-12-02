import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { recordAdminAudit } from "@/lib/developer/audit";
import { requireDeveloperApi } from "@/lib/developer/context";
import { duplicateQuizForDeveloper } from "@/services/assessment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** Copies a quiz (with all questions and answers) into a fresh unpublished draft. */
export async function POST(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-quiz-duplicate", 15, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const { id } = await params;
    const copy = await duplicateQuizForDeveloper(id);
    await recordAdminAudit(context, "developer.quiz.duplicate", "quiz", id, {
      copyQuizId: copy.id,
      questionCount: copy.questionCount,
    });
    return NextResponse.json({ ok: true, quiz: { id: copy.id } }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
