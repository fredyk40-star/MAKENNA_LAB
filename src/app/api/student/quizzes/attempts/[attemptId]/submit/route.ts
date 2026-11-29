import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireStudentUser, validationError } from "@/lib/student/api";
import { fieldErrors } from "@/lib/validation/student";
import { quizSubmitSchema } from "@/lib/validation/assessment";
import { submitQuizAttemptByIdentity } from "@/services/assessment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ attemptId: string }> };

/** The browser sends answers only; grading and rewards are computed on the server. */
export async function POST(request: Request, { params }: Context) {
  try {
    const identity = await requireStudentUser();
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "student-quiz-submit", 60, 60 * 60 * 1000, identity.id));
    if (guarded) return guarded;

    const { attemptId } = await params;
    const body = await readJson(request);
    const parsed = quizSubmitSchema.safeParse({ ...(body as Record<string, unknown>), attemptId });
    if (!parsed.success) return validationError(fieldErrors(parsed.error));

    return NextResponse.json({
      ok: true,
      result: await submitQuizAttemptByIdentity(identity, attemptId, parsed.data),
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
