import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema } from "@/lib/validation/developer";
import { resetDeveloperChildPin } from "@/services/developer-child";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.students.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-child-pin-reset", 10, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = idParamSchema.safeParse(await params);
    if (!parsed.success) return developerValidationResponse(parsed.error);

    const reset = await resetDeveloperChildPin(parsed.data.id, context);
    return NextResponse.json({ ok: true, reset });
  } catch (error) {
    return authErrorResponse(error);
  }
}
