import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireParentUser } from "@/lib/parent/api";
import { requireStudentUser } from "@/lib/student/api";
import { savePushSubscription } from "@/services/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
  userAgent?: string;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Body;
    if (!body.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
      return NextResponse.json({ ok: false, error: { code: "invalid_input", message: "Missing push subscription." } }, { status: 400 });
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
        return NextResponse.json({ ok: false, error: { code: "unauthorized", message: "Sign in to enable notifications." } }, { status: 401 });
      }
    }

    const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "push-subscribe", 30, 60 * 1000, (userId ?? childId) ?? "anon"));
    if (guarded) return guarded;

    await savePushSubscription({
      userId,
      childId,
      endpoint: body.endpoint,
      p256dh: body.keys.p256dh,
      auth: body.keys.auth,
      userAgent: body.userAgent ?? request.headers.get("user-agent"),
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
