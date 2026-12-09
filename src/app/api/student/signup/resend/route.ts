import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { fieldErrors, studentSignupEmailSchema } from "@/lib/validation/student-signup";
import { resendStudentVerification } from "@/services/student-signup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Resends the student verification email without revealing account existence. */
export async function POST(request: Request) {
  const guarded =
    csrfGuard(request) ?? (await rateLimitGuard(request, "student-signup-resend", 3, 60 * 60 * 1000));
  if (guarded) return guarded;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("invalid_input", "Invalid request body.", 400);
  }

  const parsed = studentSignupEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "validation_error",
          message: "Enter the email you used to sign up.",
          fields: fieldErrors(parsed.error),
        },
      },
      { status: 400 },
    );
  }

  try {
    await resendStudentVerification(parsed.data.email);
    return NextResponse.json({
      ok: true,
      message:
        "If that email belongs to a student account waiting for verification, a new link is on its way.",
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
