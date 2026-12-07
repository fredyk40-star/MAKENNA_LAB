import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireStudentUser } from "@/lib/student/api";
import { markAllStudentNotificationsRead } from "@/services/student-notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const identity = await requireStudentUser();
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "student-notifications-read-all", 60, 60 * 1000, identity.id));
    if (guarded) return guarded;
    const marked = await markAllStudentNotificationsRead(identity.id);
    return NextResponse.json({ ok: true, marked });
  } catch (error) {
    return authErrorResponse(error);
  }
}
