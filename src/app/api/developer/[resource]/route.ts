import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerListInput, developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { permissionForResource, requireDeveloperApi } from "@/lib/developer/context";
import { recordAdminAudit } from "@/lib/developer/audit";
import { getCrudResource } from "@/lib/developer/registry";
import { createCrudResource, listCrudResource } from "@/services/developer-crud";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ resource: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const { resource } = await params;
    // Allow teachers to read option/reference lists needed by teacher content editors/builders.
    const teacherReadable = new Set(["subjects", "age-groups", "curriculumSubjects", "curricula", "curriculum", "classes", "strands", "subStrands", "contentStandards", "curriculumIndicators"]);
    if (teacherReadable.has(resource)) {
      try {
        await requireDeveloperApi(request, permissionForResource(resource, false));
      } catch (e) {
        const { getCurrentUser } = await import("@/lib/auth/session");
        const { requireTeacherApiUser } = await import("@/lib/teacher/context");
        const user = await getCurrentUser();
        const role = (user as any)?.role;
        if (role === "teacher") await requireTeacherApiUser();
        else throw e;
      }
    } else {
      await requireDeveloperApi(request, permissionForResource(resource, false));
    }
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
    const context = await requireDeveloperApi(request, permissionForResource(resource, true));
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-crud", 100, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const definition = getCrudResource(resource);
    const body = await readDeveloperJson(request);
    const parsed = definition.schema.safeParse(body);
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const item = await createCrudResource(resource, parsed.data as Record<string, unknown>);
    await recordAdminAudit(context, "developer.create", definition.label, String(item.id), {
      code: item.code ?? item.key ?? item.title ?? item.name,
    });
    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Unknown developer resource")) {
      return apiError("not_found", "Unknown developer resource.", 404);
    }
    return authErrorResponse(error);
  }
}
