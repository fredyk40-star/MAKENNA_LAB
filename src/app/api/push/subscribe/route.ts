import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { AuthError } from "@/lib/auth/errors";
import { requireParentUser } from "@/lib/parent/api";
import { requireStudentUser } from "@/lib/student/api";
import { requireOwnedChild } from "@/services/parent";
import { savePushSubscription } from "@/services/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  endpoint?: string;
  childId?: string;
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
        if (body.childId) {
          // Parents may only register a subscription for a child they own.
          await requireOwnedChild(parent.id, body.childId);
          childId = body.childId;
        } else {
          userId = parent.id;
        }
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
    if (error instanceof AuthError && error.code === "not_found") {
      return NextResponse.json({ ok: false, error: { code: "forbidden", message: "You cannot enable notifications for that child." } }, { status: 403 });
    }
    return authErrorResponse(error);
  }
}
