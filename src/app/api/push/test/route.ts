import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireParentUser } from "@/lib/parent/api";
import { requireStudentUser } from "@/lib/student/api";
import { getPushConfigurationStatus, sendPushToChild, sendPushToUser } from "@/services/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const status = getPushConfigurationStatus();
    if (!status.ready) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "push_not_configured",
            message: "VAPID is not ready. Check that the public/private keys match and the subject is a mailto: or https: URL.",
          },
          status,
        },
        { status: 503 },
      );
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
        return NextResponse.json(
          { ok: false, error: { code: "unauthorized", message: "Sign in to test notifications." } },
          { status: 401 },
        );
      }
    }

    const ownerId = (userId ?? childId)!;
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "push-test", 5, 60 * 1000, ownerId));
    if (guarded) return guarded;

    const payload = {
      title: "MAKENNA LAB",
      body: "Push notifications are working.",
      url: childId ? "/student/notifications" : "/parent/notifications",
      tag: "push-test",
    };
    const sent = childId
      ? await sendPushToChild(childId, payload)
      : await sendPushToUser(userId!, payload);

    if (sent === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "no_subscription", message: "Enable push notifications first, then try the test again." },
        },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { ok: true, sent },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}
