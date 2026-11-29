import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { getCurrentUser } from "@/lib/auth/session";
import { deletionRequestSchema, fieldErrors } from "@/lib/validation/auth";
import { requestAccountDeletion } from "@/services/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Queues an account deletion request; nothing is deleted automatically. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return apiError("unauthorized", "You must be signed in.", 401);
  }

  const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "delete", 3, 60 * 60 * 1000, user.id));
  if (guarded) {
    return guarded;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("invalid_input", "Invalid request body.", 400);
  }

  const parsed = deletionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { code: "validation_error", message: "Check the highlighted fields.", fields: fieldErrors(parsed.error) } },
      { status: 400 },
    );
  }

  try {
    await requestAccountDeletion(user.id, parsed.data.confirmPassword, parsed.data.reason);
    return NextResponse.json({
      ok: true,
      message: "Your request has been received and is awaiting review.",
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
