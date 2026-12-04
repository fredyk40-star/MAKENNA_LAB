import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { getTutorEvaluationReport } from "@/services/tutor-evaluation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.ai.read");
    const guarded = await rateLimitGuard(request, "developer-ai-evaluation", 120, 60 * 1000, context.user.id);
    if (guarded) return guarded;
    return NextResponse.json({ ok: true, ...(await getTutorEvaluationReport()) });
  } catch (error) {
    return authErrorResponse(error);
  }
}
