import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { requireStudentUser } from "@/lib/student/api";
import { AuthError } from "@/lib/auth/errors";
import { getQuizAttemptResult } from "@/services/assessment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ attemptId: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const identity = await requireStudentUser();
    const guarded = await rateLimitGuard(request, "student-quiz-result", 120, 60 * 60 * 1000, identity.id);
    if (guarded) return guarded;

    const { attemptId } = await params;
    const result = await getQuizAttemptResult(identity.id, attemptId);
    if (!result) throw new AuthError("not_found", "This result is not available yet.");
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return authErrorResponse(error);
  }
}
