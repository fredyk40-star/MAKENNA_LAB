import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema } from "@/lib/validation/developer";
import { publishAiGeneratedContent } from "@/services/ai-generation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.ai.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-ai-publish", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;
    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    return NextResponse.json({
      ok: true,
      content: await publishAiGeneratedContent(context, parsedParams.data.id),
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
