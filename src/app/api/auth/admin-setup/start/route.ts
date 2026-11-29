import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { adminSetupSchema, developerFieldErrors } from "@/lib/validation/developer";
import { startDeveloperSetup } from "@/services/developer-auth";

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

  const parsed = adminSetupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "validation_error",
          message: "Check your details.",
          fields: developerFieldErrors(parsed.error),
        },
      },
      { status: 400 },
    );
  }

  const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "admin-setup", 5, 60 * 60 * 1000));
  if (guarded) {
    return guarded;
  }

  try {
    const result = await startDeveloperSetup(parsed.data);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return authErrorResponse(error);
  }
}
