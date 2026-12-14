import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerListInput, developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { recordAdminAudit } from "@/lib/developer/audit";
import { permissionForResource, requireDeveloperApi } from "@/lib/developer/context";
import { getCrudResource } from "@/lib/developer/registry";
import { createCrudResource, listCrudResource } from "@/services/developer-crud";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RESOURCE = "notifications";

export async function GET(request: Request) {
  try {
    const context = await requireDeveloperApi(request, permissionForResource(RESOURCE, false));
    const guarded = await rateLimitGuard(request, "developer-notifications-list", 300, 60 * 1000, context.user.id);
    if (guarded) return guarded;
    return NextResponse.json({ ok: true, ...(await listCrudResource(RESOURCE, developerListInput(request))) });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, permissionForResource(RESOURCE, true));
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-notifications-create", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const definition = getCrudResource(RESOURCE);
    const parsed = definition.schema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const item = await createCrudResource(RESOURCE, parsed.data as Record<string, unknown>);
    await recordAdminAudit(context, "developer.create", definition.label, String(item.id ?? ""), {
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
