import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { developerFieldErrors, mfaVerifySchema } from "@/lib/validation/developer";
import { verifyDeveloperMfa } from "@/services/developer-auth";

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
          message: "Enter a 6-digit code or recovery code.",
          fields: developerFieldErrors(parsed.error),
        },
      },
      { status: 400 },
    );
  }

  const guarded = csrfGuard(request) ?? (await rateLimitGuard(request, "developer-mfa", 10, 15 * 60 * 1000));
  if (guarded) {
    return guarded;
  }

  try {
    const result = await verifyDeveloperMfa(parsed.data, {
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    const response = NextResponse.json({
      ok: true,
      user: result.user,
      usedRecoveryCode: result.usedRecoveryCode,
    });
    response.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions);
    return response;
  } catch (error) {
    return authErrorResponse(error);
  }
}
