import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema, statusActionSchema } from "@/lib/validation/developer";
import { setDeveloperStudentStatus } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.students.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-student-status", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const parsed = statusActionSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const student = await setDeveloperStudentStatus(parsedParams.data.id, parsed.data.status, context);
    return NextResponse.json({ ok: true, student });
  } catch (error) {
    return authErrorResponse(error);
  }
}
