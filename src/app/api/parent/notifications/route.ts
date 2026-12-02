import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { requireParentUser } from "@/lib/parent/api";
import { listParentNotifications } from "@/services/parent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireParentUser();
    const guarded = await rateLimitGuard(request, "parent-notifications", 120, 60 * 1000, user.id);
    if (guarded) return guarded;

    const requestedLimit = Number(new URL(request.url).searchParams.get("limit") ?? 50);
    const items = await listParentNotifications(user.id, Number.isFinite(requestedLimit) ? requestedLimit : 50);
    return NextResponse.json({ ok: true, items });
  } catch (error) {
    return authErrorResponse(error);
  }
}
