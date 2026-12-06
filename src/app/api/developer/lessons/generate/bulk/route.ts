import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { bulkGenerateLessonsSchema } from "@/lib/validation/ai";
import { generateBulkLessons } from "@/services/ai-generation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Bulk AI lesson generation across the taxonomy. Creates and processes one
 * lesson generation job per subject, e.g. a sweep across every curated
 * subject, and returns the per-subject generation outcomes.
 */
export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-lesson-bulk-generate", 5, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = bulkGenerateLessonsSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const { results } = await generateBulkLessons(context, parsed.data);
    return NextResponse.json({ ok: true, results });
  } catch (error) {
    return authErrorResponse(error);
  }
}
