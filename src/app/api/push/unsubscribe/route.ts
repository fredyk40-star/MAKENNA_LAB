import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { removePushSubscription } from "@/services/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { endpoint?: string };
    if (!body.endpoint) {
      return NextResponse.json({ ok: false, error: { code: "invalid_input", message: "Missing endpoint." } }, { status: 400 });
    }
    const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "push-unsubscribe", 30, 60 * 1000));
    if (guarded) return guarded;
    await removePushSubscription(body.endpoint);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
