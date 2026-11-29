import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { fieldErrors, loginSchema } from "@/lib/validation/auth";
import { loginTeacher } from "@/services/teacher-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("invalid_input", "Invalid request body.", 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { code: "validation_error", message: "Check your details.", fields: fieldErrors(parsed.error) } },
      { status: 400 },
    );
  }

  const guarded =
    csrfGuard(request) ?? (await rateLimitGuard(request, "teacher-login", 10, 15 * 60 * 1000, parsed.data.email));
  if (guarded) return guarded;

  try {
    const result = await loginTeacher(parsed.data, {
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    const response = NextResponse.json({ ok: true, user: result.user });
    response.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions);
    return response;
  } catch (error) {
    return authErrorResponse(error);
  }
}
