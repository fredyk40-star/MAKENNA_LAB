import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireTeacherApiUser } from "@/lib/teacher/context";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { getCrudResource } from "@/lib/developer/registry";
import { deleteCrudResource, getCrudResourceById, updateCrudResource } from "@/services/developer-crud";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ resource: string; id: string }> };
const ALLOWED = new Set(["lessons", "quizzes", "games"]);

const requireTeacherApi = requireTeacherApiUser;

export async function GET(_request: Request, { params }: Context) {
  try {
    const { resource, id } = await params;
    if (!ALLOWED.has(resource)) return apiError("not_found", "Unknown teacher resource.", 404);
    await requireTeacherApi();
    getCrudResource(resource);
    const item = await getCrudResourceById(resource, id);
    if (!item) return apiError("not_found", "Record not found.", 404);
    return NextResponse.json({ ok: true, item });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const { resource, id } = await params;
    if (!ALLOWED.has(resource)) return apiError("not_found", "Unknown teacher resource.", 404);
    const user = await requireTeacherApi();
    const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "teacher-content", 100, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;
    const definition = getCrudResource(resource);
    const body = await readDeveloperJson(request);
    const parsed = definition.schema.safeParse(body);
    if (!parsed.success) return developerValidationResponse(parsed.error);
    const item = await updateCrudResource(resource, id, parsed.data as Record<string, unknown>);
    return NextResponse.json({ ok: true, item });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const { resource, id } = await params;
    if (!ALLOWED.has(resource)) return apiError("not_found", "Unknown teacher resource.", 404);
    const user = await requireTeacherApi();
    const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "teacher-content", 100, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;
    await deleteCrudResource(resource, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
