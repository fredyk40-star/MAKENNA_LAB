import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { fieldErrors, resetPasswordSchema } from "@/lib/validation/auth";
import { resetPassword } from "@/services/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: { code: "invalid_input", message: "Invalid request body." } }, { status: 400 });
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { code: "validation_error", message: "Check the highlighted fields.", fields: fieldErrors(parsed.error) } },
      { status: 400 },
    );
  }

  const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "reset", 10, 60 * 60 * 1000));
  if (guarded) {
    return guarded;
  }

  try {
    const user = await resetPassword(parsed.data.token, parsed.data.password);
    return NextResponse.json({ ok: true, user, message: "Password updated. Please sign in." });
  } catch (error) {
    return authErrorResponse(error);
  }
}
