import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import { duplicateQuizForDeveloper } from "@/services/assessment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const user = await requireTeacherApiUser();
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "teacher-quiz-duplicate", 15, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;

    const { id } = await params;
    const copy = await duplicateQuizForDeveloper(id);
    return NextResponse.json({ ok: true, quiz: { id: copy.id } }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
