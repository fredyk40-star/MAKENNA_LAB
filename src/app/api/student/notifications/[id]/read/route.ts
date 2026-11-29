import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireStudentUser } from "@/lib/student/api";
import { markStudentNotificationRead } from "@/services/student-notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const identity = await requireStudentUser();
    const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "student-notifications-read", 60, 60 * 1000, identity.id));
    if (guarded) return guarded;
    const { id } = await params;
    await markStudentNotificationRead(identity.id, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
