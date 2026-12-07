import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import { developerListInput, developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { getCrudResource } from "@/lib/developer/registry";
import { createCrudResource, listCrudResource } from "@/services/developer-crud";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ resource: string }> };
const ALLOWED = new Set(["lessons", "quizzes", "games"]);

const requireTeacherApi = requireTeacherApiUser;

export async function GET(request: Request, { params }: Context) {
  try {
    const { resource } = await params;
    if (!ALLOWED.has(resource)) return apiError("not_found", "Unknown teacher resource.", 404);
    await requireTeacherApi();
    getCrudResource(resource);
    const result = await listCrudResource(resource, developerListInput(request));
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const { resource } = await params;
    if (!ALLOWED.has(resource)) return apiError("not_found", "Unknown teacher resource.", 404);
    const user = await requireTeacherApi();
    const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "teacher-content", 100, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;

    const definition = getCrudResource(resource);
    const body = await readDeveloperJson(request);
    const parsed = definition.schema.safeParse(body);
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const item = await createCrudResource(resource, parsed.data as Record<string, unknown>);
    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Unknown developer resource")) {
      return apiError("not_found", "Unknown developer resource.", 404);
    }
    return authErrorResponse(error);
  }
}
