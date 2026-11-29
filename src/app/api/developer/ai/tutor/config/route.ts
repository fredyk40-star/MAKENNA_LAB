import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { tutorConfigUpdateSchema } from "@/lib/validation/ai-tutor";
import { getStudentTutorConfig, updateStudentTutorConfig } from "@/services/ai-tutor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireDeveloperApi(request, "developer.ai.read");
    return NextResponse.json({ ok: true, config: await getStudentTutorConfig() });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.ai.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-ai-tutor-config", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = tutorConfigUpdateSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);
    return NextResponse.json({ ok: true, config: await updateStudentTutorConfig(context, parsed.data) });
  } catch (error) {
    return authErrorResponse(error);
  }
}
