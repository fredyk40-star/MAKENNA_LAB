import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema } from "@/lib/validation/developer";
import { rescreenAiGeneratedContent } from "@/services/ai-generation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** Re-runs mandatory moderation after a manual edit so approval cannot reuse a stale verdict. */
export async function POST(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.ai.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-ai-rescreen", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = idParamSchema.safeParse(await params);
    if (!parsed.success) return developerValidationResponse(parsed.error);
    const content = await rescreenAiGeneratedContent(context, parsed.data.id);
    return NextResponse.json({ ok: true, content });
  } catch (error) {
    return authErrorResponse(error);
  }
}
