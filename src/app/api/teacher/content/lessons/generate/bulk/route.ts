import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import type { DeveloperContext } from "@/lib/developer/dto";
import { bulkGenerateLessonsSchema } from "@/lib/validation/ai";
import { generateBulkLessons } from "@/services/ai-generation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type TeacherUser = Awaited<ReturnType<typeof requireTeacherApiUser>>;
function ctx(user: TeacherUser, request: Request): DeveloperContext {
  return {
    user: { ...(user as object), permissions: ["developer.content.read", "developer.content.write"] } as DeveloperContext["user"],
    ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined,
    userAgent: request.headers.get("user-agent") ?? undefined,
  };
}

export async function POST(request: Request) {
  try {
    const user = await requireTeacherApiUser();
    const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "teacher-lesson-bulk-generate", 5, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;
    const parsed = bulkGenerateLessonsSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);
    const { results } = await generateBulkLessons(ctx(user, request), parsed.data);
    return NextResponse.json({ ok: true, results });
  } catch (error) {
    return authErrorResponse(error);
  }
}
