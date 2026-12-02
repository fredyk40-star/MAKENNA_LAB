import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard } from "@/lib/auth/api";
import { requireParentUser } from "@/lib/parent/api";
import { markAllParentNotificationsRead } from "@/services/parent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await requireParentUser();
    const guarded = csrfGuard(request);
    if (guarded) return guarded;

    const marked = await markAllParentNotificationsRead(user.id);
    return NextResponse.json({ ok: true, marked });
  } catch (error) {
    return authErrorResponse(error);
  }
}
