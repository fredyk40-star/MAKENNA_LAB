import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard } from "@/lib/auth/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { processQueuedAiJobs } from "@/services/ai-generation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function hasWorkerSecret(request: Request): boolean {
  const secret = process.env.AI_WORKER_SECRET ?? process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

async function authorize(request: Request, requireCsrf: boolean) {
  if (hasWorkerSecret(request)) return null;
  const context = await requireDeveloperApi(request);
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
    if (error instanceof Error && /super administrator/i.test(error.message)) {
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
