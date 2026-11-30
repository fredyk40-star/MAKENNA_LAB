import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import {
  CHILD_SESSION_COOKIE,
  childSessionCookieOptions,
} from "@/lib/auth/child-session";
import { fieldErrors, childCodeLoginSchema } from "@/lib/validation/auth";
import { loginStudent } from "@/services/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("invalid_input", "Invalid request body.", 400);
  }

  const parsed = childCodeLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "validation_error",
          message: "Check your child ID and PIN.",
          fields: fieldErrors(parsed.error),
        },
      },
      { status: 400 },
    );
  }

  const guarded =
    csrfGuard(request) ??
    (await rateLimitGuard(request, "child-code-login", 10, 15 * 60 * 1000, parsed.data.username));
  if (guarded) return guarded;

  try {
    const result = await loginStudent(parsed.data, {
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    const response = NextResponse.json({ ok: true, identity: result.identity });
    response.cookies.set(CHILD_SESSION_COOKIE, result.token, childSessionCookieOptions);
    return response;
  } catch (error) {
    return authErrorResponse(error);
  }
}
