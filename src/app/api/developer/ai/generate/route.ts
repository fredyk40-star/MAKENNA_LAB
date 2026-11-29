import { NextResponse } from "next/server";
import { after } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readDeveloperJson } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { enqueueAiGeneration, processAiGenerationJob } from "@/services/ai-generation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.ai.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-ai-generate", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const body = await readDeveloperJson(request);
    const job = await enqueueAiGeneration(context, body, {
      requestKey: typeof body.requestKey === "string" ? body.requestKey : undefined,
    });

    if (job.status === "queued") {
      after(async () => {
        try {
          await processAiGenerationJob(job.id);
        } catch (error) {
          console.error("[ai-studio] background generation failed", error instanceof Error ? error.message : "unknown error");
        }
      });
    }

    return NextResponse.json({ ok: true, job }, { status: 202 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
