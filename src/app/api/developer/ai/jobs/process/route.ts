import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard } from "@/lib/auth/api";
import { AuthError } from "@/lib/auth/errors";
import { requireDeveloperApi } from "@/lib/developer/context";
import { hasWorkerSecret } from "@/lib/security/worker";
import { processQueuedAiJobs } from "@/services/ai-generation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function authorize(request: Request, requireCsrf: boolean) {
  if (hasWorkerSecret(request)) return null;
  const context = await requireDeveloperApi(request, "developer.ai.write");
  if (requireCsrf) return csrfGuard(request);
  void context;
  return null;
}

export async function POST(request: Request) {
  try {
    const guarded = await authorize(request, true);
    if (guarded) return guarded;
    const jobs = await processQueuedAiJobs(3);
    return NextResponse.json({ ok: true, processed: jobs.length, jobs });
  } catch (error) {
    if (error instanceof AuthError && error.code === "unauthorized") {
      return apiError("unauthorized", "Worker secret or super-admin MFA session required.", 401);
    }
    return authErrorResponse(error);
  }
}

/** Allows Vercel Cron or an operator to drain the queue with a Bearer secret. */
export async function GET(request: Request) {
  if (!hasWorkerSecret(request)) {
    return apiError("unauthorized", "Worker secret required.", 401);
  }
  try {
    const jobs = await processQueuedAiJobs(3);
    return NextResponse.json({ ok: true, processed: jobs.length, jobs });
  } catch (error) {
    return authErrorResponse(error);
  }
}
