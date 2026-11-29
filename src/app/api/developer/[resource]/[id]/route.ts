import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { recordAdminAudit } from "@/lib/developer/audit";
import { permissionForResource, requireDeveloperApi } from "@/lib/developer/context";
import { getCrudResource } from "@/lib/developer/registry";
import { deleteCrudResource, getCrudResourceById, updateCrudResource } from "@/services/developer-crud";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ resource: string; id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const { resource, id } = await params;
    await requireDeveloperApi(request, permissionForResource(resource, false));
    getCrudResource(resource);
    const item = await getCrudResourceById(resource, id);
    return NextResponse.json({ ok: true, item });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const { resource, id } = await params;
    const context = await requireDeveloperApi(request, permissionForResource(resource, true));
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-crud", 100, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const definition = getCrudResource(resource);
    const body = await readDeveloperJson(request);
    const parsed = definition.schema.safeParse(body);
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const item = await updateCrudResource(resource, id, parsed.data as Record<string, unknown>, context);
    await recordAdminAudit(context, "developer.update", definition.label, id, {
      code: item.code ?? item.key ?? item.title ?? item.name,
    });
    return NextResponse.json({ ok: true, item });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Unknown developer resource")) {
      return apiError("not_found", "Unknown developer resource.", 404);
    }
    return authErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const { resource, id } = await params;
    const context = await requireDeveloperApi(request, permissionForResource(resource, true));
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-crud", 50, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const definition = getCrudResource(resource);
    await deleteCrudResource(resource, id);
    await recordAdminAudit(context, "developer.delete", definition.label, id, {});
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Unknown developer resource")) {
      return apiError("not_found", "Unknown developer resource.", 404);
    }
    return authErrorResponse(error);
  }
}
