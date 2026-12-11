import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { fieldErrors, studentSignupReferralSchema, studentSignupSchema } from "@/lib/validation/student-signup";
import { createStudentAccount } from "@/services/student-signup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Creates a student account in Supabase and sends the verification email. */
export async function POST(request: Request) {
  const guarded =
    csrfGuard(request) ?? (await rateLimitGuard(request, "student-signup", 5, 60 * 60 * 1000));
  if (guarded) return guarded;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("invalid_input", "Invalid request body.", 400);
  }

  const parsed = studentSignupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "validation_error",
          message: "Please check the highlighted fields.",
          fields: fieldErrors(parsed.error),
        },
      },
      { status: 400 },
    );
  }

  const rawReferral = (body && typeof body === "object" && "referralCode" in (body as Record<string, unknown>))
    ? (body as Record<string, unknown>).referralCode
    : null;
  const referralParsed = studentSignupReferralSchema.safeParse(rawReferral);
  const referralCode = referralParsed.success ? (referralParsed.data ?? null) : null;

  try {
    const result = await createStudentAccount({ ...parsed.data, referralCode }, {
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    return NextResponse.json({
      ok: true,
      username: result.username,
      email: result.email,
      emailDelivered: result.emailDelivered,
      resent: result.resent,
      message: result.resent
        ? "This email is already waiting for verification. We sent a fresh link."
        : "Account created. Check your email to verify it.",
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
