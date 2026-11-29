import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { requireStudentUser } from "@/lib/student/api";
import { getStudentUnreadNotificationCount } from "@/services/student-notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const identity = await requireStudentUser();
    const guarded = await rateLimitGuard(request, "student-notifications-count", 300, 60 * 1000, identity.id);
    if (guarded) return guarded;
    const count = await getStudentUnreadNotificationCount(identity.id);
    return NextResponse.json({ ok: true, count }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return authErrorResponse(error);
  }
}
