import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerListInput, developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { developerManagedUserCreateSchema } from "@/lib/validation/developer";
import { createDeveloperManagedUser, listDeveloperUsers } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.users.read");
    const guarded = await rateLimitGuard(request, "developer-users-list", 300, 60 * 1000, context.user.id);
    if (guarded) return guarded;
    return NextResponse.json({ ok: true, ...(await listDeveloperUsers(developerListInput(request))) });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.users.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-user-create", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = developerManagedUserCreateSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const user = await createDeveloperManagedUser(parsed.data, context);
    return NextResponse.json({ ok: true, user }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
