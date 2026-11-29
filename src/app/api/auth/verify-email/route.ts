import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { fieldErrors, verificationSchema } from "@/lib/validation/auth";
import { verifyEmail } from "@/services/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "verify", 20, 60 * 60 * 1000));
  if (guarded) {
    return guarded;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid_input", message: "Invalid request body." } }, { status: 400 });
  }

  const parsed = verificationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { code: "validation_error", message: "Invalid verification link.", fields: fieldErrors(parsed.error) } },
      { status: 400 },
    );
  }

  try {
    const user = await verifyEmail(parsed.data.token);
    return NextResponse.json({ ok: true, user, message: "Email verified. You can now sign in." });
  } catch (error) {
    return authErrorResponse(error);
  }
}
