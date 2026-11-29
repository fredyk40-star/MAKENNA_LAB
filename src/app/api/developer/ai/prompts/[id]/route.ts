import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema } from "@/lib/validation/developer";
import { promptVersionSchema } from "@/lib/validation/ai";
import { updateAiPromptVersion } from "@/services/ai-generation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.ai.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-ai-prompt", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;
    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const parsed = promptVersionSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);
    return NextResponse.json({
      ok: true,
      prompt: await updateAiPromptVersion(context, parsedParams.data.id, parsed.data),
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
