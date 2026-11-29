import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireParentUser } from "@/lib/parent/api";
import { requireStudentUser } from "@/lib/student/api";
import { removeOwnedPushSubscription } from "@/services/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { endpoint?: string };
    if (!body.endpoint) {
      return NextResponse.json({ ok: false, error: { code: "invalid_input", message: "Missing endpoint." } }, { status: 400 });
    }

    let userId: string | null = null;
    let childId: string | null = null;
    try {
      const student = await requireStudentUser();
      childId = student.id;
    } catch {
      try {
        const parent = await requireParentUser();
        userId = parent.id;
      } catch {
        return NextResponse.json({ ok: false, error: { code: "unauthorized", message: "Sign in to disable notifications." } }, { status: 401 });
      }
    }

    const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "push-unsubscribe", 30, 60 * 1000, (userId ?? childId) ?? "anon"));
    if (guarded) return guarded;
    await removeOwnedPushSubscription(body.endpoint, { userId, childId });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
