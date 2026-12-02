import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { curriculumSubjects, quizzes } from "@/lib/db/schema";
import { requireDeveloperApi } from "@/lib/developer/context";
import { nextCodeFromPattern } from "@/lib/developer/code-suggestions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Returns an unused quiz code scoped to the selected curriculum subject. */
export async function GET(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.read");
    const guarded = await rateLimitGuard(
      request,
      "developer-quiz-code-suggestion",
      120,
      60 * 60 * 1000,
      context.user.id,
    );
    if (guarded) return guarded;

    const params = new URL(request.url).searchParams;
    const curriculumSubjectId = params.get("curriculumSubjectId")?.trim() ?? "";
    const pattern = params.get("pattern")?.trim().toLowerCase() ?? "";
    if (!curriculumSubjectId || curriculumSubjectId.length > 36) {
      throw new AuthError("invalid_input", "Select a curriculum subject before generating a code.");
    }
    if (!pattern || pattern.length > 60 || !/^[a-z0-9-]+$/.test(pattern)) {
      throw new AuthError("invalid_input", "A valid topic is required to generate a quiz code.");
    }

    const [curriculumSubject] = await db
      .select({ id: curriculumSubjects.id })
      .from(curriculumSubjects)
      .where(eq(curriculumSubjects.id, curriculumSubjectId))
      .limit(1);
    if (!curriculumSubject) {
      throw new AuthError("invalid_input", "Select a curriculum subject that exists.");
    }

    const existing = await db
      .select({ code: quizzes.code })
      .from(quizzes)
      .where(eq(quizzes.curriculumSubjectId, curriculumSubjectId));
    const usedCodes = new Set(existing.map((quiz) => quiz.code.toLowerCase()));
    const code = usedCodes.has(pattern) ? nextCodeFromPattern(pattern, [...usedCodes]) : pattern;

    return NextResponse.json({ ok: true, code });
  } catch (error) {
    return authErrorResponse(error);
  }
}
