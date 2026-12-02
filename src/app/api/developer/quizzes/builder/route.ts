import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { quizBuilderRequestSchema } from "@/lib/validation/assessment";
import { createQuizWithQuestions } from "@/services/assessment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Creates a multi-format quiz and its fully validated question configuration. */
export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-quiz-builder", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = quizBuilderRequestSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const quiz = await createQuizWithQuestions(parsed.data);
    return NextResponse.json({ ok: true, quiz }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
