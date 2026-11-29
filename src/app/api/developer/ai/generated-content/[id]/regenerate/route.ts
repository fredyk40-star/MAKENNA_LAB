import { NextResponse } from "next/server";
import { after } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerValidationResponse, readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { idParamSchema } from "@/lib/validation/developer";
import { processAiGenerationJob, regenerateAiContentSection } from "@/services/ai-generation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const context = await requireDeveloperApi(request, "developer.ai.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-ai-regenerate", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;
    const parsedParams = idParamSchema.safeParse(await params);
    if (!parsedParams.success) return developerValidationResponse(parsedParams.error);
    const body = await readDeveloperJson(request);
    const job = await regenerateAiContentSection(context, parsedParams.data.id, body);
    if (job.status === "queued") {
      after(async () => {
        try {
          await processAiGenerationJob(job.id);
        } catch (error) {
          console.error("[ai-studio] background regeneration failed", error instanceof Error ? error.message : "unknown error");
        }
      });
    }
    return NextResponse.json({ ok: true, job }, { status: 202 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
