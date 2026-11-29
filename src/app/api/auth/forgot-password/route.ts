import { NextResponse } from "next/server";

import { apiError, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { emailSchema } from "@/lib/validation/auth";
import { requestPasswordReset } from "@/services/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }

  const parsed = emailSchema.safeParse(body ?? {});
  const subject = parsed.success ? parsed.data.email : "invalid";
  const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "forgot", 5, 60 * 60 * 1000, subject));
  if (guarded) {
    return guarded;
  }
  if (!parsed.success) {
    return apiError("validation_error", "Enter a valid email address.", 400);
  }

  await requestPasswordReset(parsed.data.email);

  // Identical response whether or not the account exists: no enumeration.
  return NextResponse.json({
    ok: true,
    message: "If an account exists for that email, a reset link has been sent.",
  });
}
