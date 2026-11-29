import "server-only";

import { NextResponse } from "next/server";

import { AuthError } from "@/lib/auth/errors";
import { CSRF_COOKIE, CSRF_HEADER, validateCsrf } from "@/lib/security/csrf";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";

/** Shared route-handler guards for all state-changing auth endpoints. */

export function apiError(code: string, message: string, status: number): NextResponse {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

export function authErrorResponse(error: unknown): NextResponse {
  if (error instanceof AuthError) {
    const status =
      error.code === "invalid_token"
        ? 400
        : error.code === "too_many_attempts"
          ? 429
          : error.code === "not_configured"
            ? 500
            : error.code === "provider_error"
              ? 502
              : error.code === "unauthorized"
              ? 401
              : error.code === "not_found"
                ? 404
                : error.code === "username_taken"
                  ? 409
                  : 400;
    return apiError(error.code, error.message, status);
  }
  console.error("[auth] unexpected error", error);
  return apiError("internal_error", "Something went wrong. Please try again.", 500);
}

export function csrfGuard(request: Request): NextResponse | null {
  if (validateCsrf(request)) {
    return null;
  }
  return apiError("invalid_csrf", "Invalid CSRF token. Please refresh the page.", 403);
}

export async function rateLimitGuard(
  request: Request,
  action: string,
  limit: number,
  windowMs: number,
  subject?: string,
): Promise<NextResponse | null> {
  const key = `${action}:${clientIp(request)}:${subject ?? ""}`;
  const result = await checkRateLimit(key, limit, windowMs);
  if (result.allowed) {
    return null;
  }
  const response = apiError(
    "too_many_attempts",
    "Too many attempts. Please try again later.",
    429,
  );
  response.headers.set("Retry-After", String(result.retryAfterSeconds));
  return response;
}

export function applyCsrfCookie(response: NextResponse, token: string): void {
  response.cookies.set(CSRF_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export function csrfHeaderName(): string {
  return CSRF_HEADER;
}
