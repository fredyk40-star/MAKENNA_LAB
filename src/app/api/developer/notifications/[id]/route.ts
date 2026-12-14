import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { recordAdminAudit } from "@/lib/developer/audit";
import { permissionForResource, requireDeveloperApi } from "@/lib/developer/context";
import { getCrudResource } from "@/lib/developer/registry";
import { deleteCrudResource, getCrudResourceById, updateCrudResource } from "@/services/developer-crud";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RESOURCE = "notifications";
type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    await requireDeveloperApi(request, permissionForResource(RESOURCE, false));
    getCrudResource(RESOURCE);
    const item = await getCrudResourceById(RESOURCE, id);
    return NextResponse.json({ ok: true, item });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const context = await requireDeveloperApi(request, permissionForResource(RESOURCE, true));
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-notifications-update", 100, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const definition = getCrudResource(RESOURCE);
    const parsed = definition.schema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const item = await updateCrudResource(RESOURCE, id, parsed.data as Record<string, unknown>);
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
    const { id } = await params;
    const context = await requireDeveloperApi(request, permissionForResource(RESOURCE, true));
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-notifications-delete", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const definition = getCrudResource(RESOURCE);
    await deleteCrudResource(RESOURCE, id);
    await recordAdminAudit(context, "developer.delete", definition.label, id, {});
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Unknown developer resource")) {
      return apiError("not_found", "Unknown developer resource.", 404);
    }
    return authErrorResponse(error);
  }
}
