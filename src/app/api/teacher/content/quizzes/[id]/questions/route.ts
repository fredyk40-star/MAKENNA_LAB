import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import { quizQuestionsUpdateSchema } from "@/lib/validation/assessment";
import { getQuizQuestionsForDeveloper, replaceQuizQuestions } from "@/services/assessment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  try {
    await requireTeacherApiUser();
    const { id } = await params;
    const result = await getQuizQuestionsForDeveloper(id);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PUT(request: Request, { params }: Context) {
  try {
    const user = await requireTeacherApiUser();
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "teacher-quiz-questions-write", 60, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;

    const { id } = await params;
    const parsed = quizQuestionsUpdateSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const result = await replaceQuizQuestions(id, parsed.data.questions);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return authErrorResponse(error);
  }
}
