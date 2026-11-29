import { NextResponse } from "next/server";

import { authErrorResponse } from "@/lib/auth/api";
import { developerListInput } from "@/lib/developer/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { listAiGenerationJobs } from "@/services/ai-generation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireDeveloperApi(request, "developer.ai.read");
    return NextResponse.json({ ok: true, ...(await listAiGenerationJobs(developerListInput(request))) });
  } catch (error) {
    return authErrorResponse(error);
  }
}
