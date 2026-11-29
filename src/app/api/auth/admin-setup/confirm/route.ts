import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerFieldErrors, mfaVerifySchema } from "@/lib/validation/developer";
import { confirmDeveloperSetup } from "@/services/developer-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "invalid_input", message: "Invalid request body." } },
      { status: 400 },
    );
  }

  const parsed = mfaVerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "validation_error",
          message: "Enter a valid 6-digit authenticator code.",
          fields: developerFieldErrors(parsed.error),
        },
      },
      { status: 400 },
    );
  }

  const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "admin-setup-confirm", 10, 15 * 60 * 1000));
  if (guarded) {
    return guarded;
  }

  try {
    await confirmDeveloperSetup(parsed.data);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
