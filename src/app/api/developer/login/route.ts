import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { developerFieldErrors, developerLoginSchema } from "@/lib/validation/developer";
import { loginDeveloper } from "@/services/developer-auth";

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

  const parsed = developerLoginSchema.safeParse(body);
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

  const guarded =
    csrfGuard(request) ?? (await rateLimitGuard(request, "developer-login", 10, 15 * 60 * 1000, parsed.data.email));
  if (guarded) {
    return guarded;
  }

  try {
    const result = await loginDeveloper(parsed.data, {
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return authErrorResponse(error);
  }
}
