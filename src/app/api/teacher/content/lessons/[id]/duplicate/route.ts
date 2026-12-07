import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse } from "@/lib/developer/api";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import type { DeveloperContext } from "@/lib/developer/dto";
import { idParamSchema } from "@/lib/validation/developer";
import { duplicateLessonForDeveloper } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
type TeacherUser = Awaited<ReturnType<typeof requireTeacherApiUser>>;
function ctx(user: TeacherUser, request: Request): DeveloperContext {
  return {
    user: { ...(user as object), permissions: ["developer.content.read", "developer.content.write"] } as DeveloperContext["user"],
    ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined,
    userAgent: request.headers.get("user-agent") ?? undefined,
  };
}

export async function POST(request: Request, { params }: Context) {
  try {
    const user = await requireTeacherApiUser();
    const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "teacher-lesson-duplicate", 20, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;
    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const lesson = await duplicateLessonForDeveloper(parsedParams.data.id, ctx(user, request));
    return NextResponse.json({ ok: true, lesson }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
