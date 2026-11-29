import { NextResponse } from "next/server";

import { authErrorResponse, rateLimitGuard } from "@/lib/auth/api";
import { requireStudentUser } from "@/lib/student/api";
import { getStudentUnreadNotificationCount, listStudentNotifications } from "@/services/student-notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const identity = await requireStudentUser();
    const guarded = await rateLimitGuard(request, "student-notifications", 60, 60 * 1000, identity.id);
    if (guarded) return guarded;
    const [notifications, unreadCount] = await Promise.all([
      listStudentNotifications(identity.id),
      getStudentUnreadNotificationCount(identity.id),
    ]);
    return NextResponse.json({ ok: true, notifications, unreadCount }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return authErrorResponse(error);
  }
}
