import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard, rateLimitGuard } from "@/lib/auth/api";
import {
  CHILD_SESSION_COOKIE,
  childSessionCookieOptions,
} from "@/lib/auth/child-session";
import { AuthError } from "@/lib/auth/errors";
import {
  SELF_SIGNUP_SESSION_COOKIE,
  selfSignupSessionCookieOptions,
} from "@/lib/auth/self-signup-session";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { fieldErrors, studentLoginSchema } from "@/lib/validation/student";
import { loginStudent } from "@/services/student";
import { loginSelfSignupStudent } from "@/services/student-signup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Student login checks the MySQL child credentials first (parent-created
 * learners), then falls back to a Supabase self-signup account. Both paths use
 * the same username + PIN form but issue different cookies.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("invalid_input", "Invalid request body.", 400);
  }

  const parsed = studentLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "validation_error",
          message: "Check your username and PIN.",
          fields: fieldErrors(parsed.error),
        },
      },
      { status: 400 },
    );
  }

  const guarded =
    csrfGuard(request) ?? (await rateLimitGuard(request, "student-login", 10, 15 * 60 * 1000, parsed.data.username));
  if (guarded) {
    return guarded;
  }

  const context = {
    ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined,
    userAgent: request.headers.get("user-agent") ?? undefined,
  };

  try {
    const result = await loginStudent(parsed.data, context);

    const response = NextResponse.json({ ok: true, identity: result.identity });
    response.cookies.set(CHILD_SESSION_COOKIE, result.token, childSessionCookieOptions);
    return response;
  } catch (error) {
    // Only a plain mismatch falls through to the second database. Lockouts and
    // other account states must surface directly. If Supabase is not configured
    // there is nothing to fall back to, so keep the original mismatch.
    if (!(error instanceof AuthError) || error.code !== "invalid_credentials") {
      return authErrorResponse(error);
    }
    if (!isSupabaseConfigured()) {
      return authErrorResponse(error);
    }

    try {
      const result = await loginSelfSignupStudent(parsed.data, context);

      if (result.sessionKind === "child") {
        const response = NextResponse.json({
          ok: true,
          source: "self-signup",
          student: result.student,
          redirect: "/student/dashboard",
        });
        response.cookies.set(CHILD_SESSION_COOKIE, result.token, childSessionCookieOptions);
        response.cookies.set(SELF_SIGNUP_SESSION_COOKIE, "", {
          ...selfSignupSessionCookieOptions,
          maxAge: 0,
        });
        return response;
      }

      const response = NextResponse.json({
        ok: true,
        source: "self-signup",
        student: result.student,
        redirect: "/student/welcome",
      });
      response.cookies.set(
        SELF_SIGNUP_SESSION_COOKIE,
        result.token,
        selfSignupSessionCookieOptions,
      );
      response.cookies.set(CHILD_SESSION_COOKIE, "", { ...childSessionCookieOptions, maxAge: 0 });
      return response;
    } catch (selfError) {
      if (selfError instanceof AuthError && selfError.code !== "invalid_credentials") {
        return authErrorResponse(selfError);
      }
      return authErrorResponse(error);
    }
  }
}
