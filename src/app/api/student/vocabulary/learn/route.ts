import { NextResponse } from "next/server";
import { z } from "zod";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireStudentUser } from "@/lib/student/api";
import { markVocabularyLearned } from "@/services/vocabulary";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ wordId: z.string().min(1).max(80) });

export async function POST(request: Request) {
  try {
    const identity = await requireStudentUser();
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "student-vocab-learn", 120, 60 * 1000, identity.id));
    if (guarded) return guarded;
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return apiError("invalid_input", "Invalid word.", 400);
    await markVocabularyLearned(identity.id, parsed.data.wordId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
