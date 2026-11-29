import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireStudentUser, validationError } from "@/lib/student/api";
import { fieldErrors } from "@/lib/validation/student";
import { quizStartSchema } from "@/lib/validation/assessment";
import { startQuizAttempt } from "@/services/assessment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** Starts a server-owned attempt; question order, options and timer are fixed here. */
export async function POST(request: Request, { params }: Context) {
  try {
    const identity = await requireStudentUser();
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "student-quiz-start", 60, 60 * 60 * 1000, identity.id));
    if (guarded) return guarded;

    const parsed = quizStartSchema.safeParse((await readJson(request)) ?? {});
    if (!parsed.success) return validationError(fieldErrors(parsed.error));

    const { id } = await params;
    return NextResponse.json({
      ok: true,
      attempt: await startQuizAttempt(identity, id, parsed.data),
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
