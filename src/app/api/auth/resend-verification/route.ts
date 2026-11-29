import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { emailSchema } from "@/lib/validation/auth";
import { resendVerification } from "@/services/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let email = "";
  try {
    email = ((await request.json()) as { email?: string }).email ?? "";
  } catch {
    // Fall through to the generic response; never reveal account existence.
  }

  const parsed = emailSchema.safeParse({ email });
  const subject = parsed.success ? parsed.data.email : "invalid";
  const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "resend", 5, 60 * 60 * 1000, subject));
  if (guarded) {
    return guarded;
  }
  if (!parsed.success) {
    return apiError("validation_error", "Enter a valid email address.", 400);
  }

  try {
    await resendVerification(parsed.data.email);
  } catch (error) {
    return authErrorResponse(error);
  }

  return NextResponse.json({
    ok: true,
    message: "If the account needs verification, a new link has been sent.",
  });
}
