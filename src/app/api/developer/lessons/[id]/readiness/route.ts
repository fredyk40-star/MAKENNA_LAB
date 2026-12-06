import { NextResponse } from "next/server";

import { authErrorResponse } from "@/lib/auth/api";
import { developerValidationResponse } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema } from "@/lib/validation/developer";
import { getLessonReadiness } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.content.read");
    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);

    const readiness = await getLessonReadiness(parsedParams.data.id);
    return NextResponse.json({
      ok: true,
      readiness,
      canManageWorkflow: context.user.roles.includes("super_admin"),
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
