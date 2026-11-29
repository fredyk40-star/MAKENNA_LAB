import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema, userRolesSchema } from "@/lib/validation/developer";
import { setDeveloperUserRoles } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.roles.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-user-roles", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const parsed = userRolesSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const user = await setDeveloperUserRoles(parsedParams.data.id, parsed.data.roleCodes, context);
    return NextResponse.json({ ok: true, user });
  } catch (error) {
    return authErrorResponse(error);
  }
}
