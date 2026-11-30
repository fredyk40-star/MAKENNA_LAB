import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { listDeveloperChildRequests } from "@/services/child-account-requests";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.students.read");
    const guarded = await rateLimitGuard(request, "developer-child-requests", 300, 60 * 1000, context.user.id);
    if (guarded) return guarded;

    const status = new URL(request.url).searchParams.get("status") === "all" ? "all" : "pending";
    return NextResponse.json(
      { ok: true, ...(await listDeveloperChildRequests(status)) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}
