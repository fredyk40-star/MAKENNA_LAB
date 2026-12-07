import { NextResponse } from "next/server";
import { z } from "zod";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import type { DeveloperContext } from "@/lib/developer/dto";
import { idParamSchema } from "@/lib/validation/developer";
import { moveLessonSection } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };
const reorderSchema = z.object({ sectionId: z.string().trim().min(1).max(80), direction: z.enum(["up", "down"]) });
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
    const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "teacher-lesson-section", 60, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;
    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const parsed = reorderSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);
    const items = await moveLessonSection(parsedParams.data.id, parsed.data.sectionId, parsed.data.direction, ctx(user, request));
    return NextResponse.json({ ok: true, items });
  } catch (error) {
    return authErrorResponse(error);
  }
}
