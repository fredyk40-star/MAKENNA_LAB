import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { promptCreateSchema } from "@/lib/validation/ai";
import { createAiPromptVersion, listAiPromptVersions } from "@/services/ai-generation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireDeveloperApi(request, "developer.ai.read");
    const generatorKey = new URL(request.url).searchParams.get("generatorKey") ?? undefined;
    return NextResponse.json({ ok: true, prompts: await listAiPromptVersions(generatorKey) });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.ai.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-ai-prompt", 60, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;
    const parsed = promptCreateSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) return developerValidationResponse(parsed.error);
    return NextResponse.json({ ok: true, prompt: await createAiPromptVersion(context, parsed.data) }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
