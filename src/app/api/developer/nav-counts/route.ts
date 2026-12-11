import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { getDeveloperNavCounts } from "@/services/developer-admin";
import { getDeveloperSupportUnreadCount } from "@/services/support-chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.analytics.read");
    const guarded = await rateLimitGuard(request, "developer-nav-counts", 300, 60 * 1000, context.user.id);
    if (guarded) return guarded;
    const [counts, unreadSupportChats] = await Promise.all([
      getDeveloperNavCounts(context.user.id),
      getDeveloperSupportUnreadCount(),
    ]);
    return NextResponse.json(
      { ok: true, counts: { ...counts, unreadSupportChats } },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}
