import { NextResponse } from "next/server";

import { apiError, authErrorResponse } from "@/lib/auth/api";
import { hasWorkerSecret } from "@/lib/security/worker";
import { sendWeeklyParentDigests } from "@/services/parent-digest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handle(request: Request) {
  if (!hasWorkerSecret(request)) {
    return apiError("unauthorized", "Worker secret required.", 401);
  }
  try {
    const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";
    const result = await sendWeeklyParentDigests({ dryRun });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export const GET = handle;
export const POST = handle;
