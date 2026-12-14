import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireDeveloperApi } from "@/lib/developer/context";
import { broadcastNotificationSchema, developerFieldErrors } from "@/lib/validation/developer";
import { readDeveloperJson } from "@/lib/developer/api";
import { broadcastNotification } from "@/services/developer-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const context = await requireDeveloperApi(request, "developer.notifications.write");
    const guarded =
      csrfGuard(request) ?? (await rateLimitGuard(request, "developer-notification-broadcast", 30, 60 * 60 * 1000, context.user.id));
    if (guarded) return guarded;

    const parsed = broadcastNotificationSchema.safeParse(await readDeveloperJson(request));
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "validation_error",
            message: "Check the highlighted fields.",
            fields: developerFieldErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const result = await broadcastNotification(parsed.data, context);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return authErrorResponse(error);
  }
}
