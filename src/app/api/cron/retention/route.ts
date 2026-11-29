import { NextResponse } from "next/server";

import { apiError, authErrorResponse } from "@/lib/auth/api";
import { hasWorkerSecret } from "@/lib/security/worker";
import { runRetentionSweep } from "@/services/retention";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handle(request: Request) {
  if (!hasWorkerSecret(request)) {
    return apiError("unauthorized", "Worker secret required.", 401);
  }
  try {
    const result = await runRetentionSweep();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export const GET = handle;
export const POST = handle;
