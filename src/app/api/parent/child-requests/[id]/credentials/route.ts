import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { requireParentUser } from "@/lib/parent/api";
import { revealChildRequestPin } from "@/services/child-account-requests";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const user = await requireParentUser();
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "parent-child-request-pin", 20, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;

    const { id } = await params;
    const credentials = await revealChildRequestPin(user.id, id);
    return NextResponse.json(
      { ok: true, credentials },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}
