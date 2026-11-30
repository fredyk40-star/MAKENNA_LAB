import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { readJson, requireParentUser } from "@/lib/parent/api";
import { childAccountRequestSchema, fieldErrors } from "@/lib/validation/parent";
import {
  createChildAccountRequest,
  listParentChildRequests,
} from "@/services/child-account-requests";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireParentUser();
    const guarded = await rateLimitGuard(request, "parent-child-requests-list", 120, 60 * 1000, user.id);
    if (guarded) return guarded;
    return NextResponse.json(
      { ok: true, items: await listParentChildRequests(user.id) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireParentUser();
    const guarded =
      csrfGuard(request) ??
      (await rateLimitGuard(request, "parent-child-request-create", 10, 60 * 60 * 1000, user.id));
    if (guarded) return guarded;

    const parsed = childAccountRequestSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "validation_error",
            message: "Check the child details and try again.",
            fields: fieldErrors(parsed.error),
          },
        },
        { status: 400 },
      );
    }

    const item = await createChildAccountRequest(user.id, parsed.data);
    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
