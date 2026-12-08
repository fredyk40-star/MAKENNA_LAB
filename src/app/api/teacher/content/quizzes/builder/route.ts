import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import { quizBuilderRequestSchema } from "@/lib/validation/assessment";
import { createQuizWithQuestions } from "@/services/assessment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await requireTeacherApiUser();
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "teacher-quiz-builder", 30, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;

    const parsed = quizBuilderRequestSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const quiz = await createQuizWithQuestions(parsed.data);
    return NextResponse.json({ ok: true, quiz }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
