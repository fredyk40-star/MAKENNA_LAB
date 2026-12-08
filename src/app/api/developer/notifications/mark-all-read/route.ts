import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { markAllDeveloperNotificationsRead } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.notifications.write");
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "developer-notifications-read-all", 60, 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const marked = await markAllDeveloperNotificationsRead(context.user.id);
    return NextResponse.json(
      { ok: true, marked },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}
