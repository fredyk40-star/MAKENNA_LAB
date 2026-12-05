import { NextResponse } from "next/server";

import { authErrorResponse, apiError, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { registrationSchema, fieldErrors } from "@/lib/validation/auth";
import { registerParent } from "@/services/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "register", 5, 60 * 60 * 1000));
  if (guarded) {
    return guarded;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("invalid_input", "Invalid request body.", 400);
  }

  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { code: "validation_error", message: "Please check the highlighted fields.", fields: fieldErrors(parsed.error) } },
      { status: 400 },
    );
  }

  try {
    const result = await registerParent(parsed.data);
    return NextResponse.json(
      {
        ok: true,
        user: result.user,
        emailDelivered: result.emailDelivered,
        message: result.emailDelivered
          ? "Account created. Check your email to verify your address."
          : "Account created, but the verification email could not be delivered. Request a new link from the verification page.",
      },
      { status: 201 },
    );
  } catch (error) {
    if ((error as { code?: string }).code === "email_taken") {
      return apiError(
        "email_unavailable",
        "This email cannot be used for a new account. Try signing in or resetting your password.",
        409,
      );
    }
    return authErrorResponse(error);
  }
}
