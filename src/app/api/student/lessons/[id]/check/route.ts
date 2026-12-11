import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireStudentUser, validationError } from "@/lib/student/api";
import { fieldErrors, lessonExerciseCheckSchema } from "@/lib/validation/student";
import { checkLessonExercise } from "@/services/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const identity = await requireStudentUser();
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "student-lesson-check", 120, 60 * 60 * 1000, identity.id));
    if (guarded) return guarded;

    const parsed = lessonExerciseCheckSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return validationError(fieldErrors(parsed.error));
    }

    const { id } = await params;
    return NextResponse.json({
      ok: true,
      result: await checkLessonExercise(identity.id, id, parsed.data.exerciseId, parsed.data.response),
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
