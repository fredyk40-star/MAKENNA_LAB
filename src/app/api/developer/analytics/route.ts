import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { getDeveloperAnalytics } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.analytics.read");
    const guarded = await rateLimitGuard(request, "developer-analytics", 300, 60 * 1000, context.user.id);
    if (guarded) return guarded;
    return NextResponse.json({ ok: true, ...(await getDeveloperAnalytics()) });
  } catch (error) {
    return authErrorResponse(error);
  }
}
