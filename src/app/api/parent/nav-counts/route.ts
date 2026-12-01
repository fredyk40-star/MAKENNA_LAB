import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { requireParentUser } from "@/lib/parent/api";
import { getParentNavCounts } from "@/services/parent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireParentUser();
    const guarded = await rateLimitGuard(request, "parent-nav-counts", 300, 60 * 1000, user.id);
    if (guarded) return guarded;
    return NextResponse.json(
      { ok: true, counts: await getParentNavCounts(user.id) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}
