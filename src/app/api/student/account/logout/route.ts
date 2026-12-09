import { NextResponse } from "next/server";

import { apiError, authErrorResponse, csrfGuard } from "@/lib/auth/api";
import {
  SELF_SIGNUP_SESSION_COOKIE,
  getSelfSignupSessionTokenFromCookies,
  revokeSelfSignupSession,
  selfSignupSessionCookieOptions,
} from "@/lib/auth/self-signup-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Signs a self-signup student out by deleting the Supabase session row. */
export async function POST(request: Request) {
  const guarded = csrfGuard(request);
  if (guarded) return guarded;

  try {
    const token = await getSelfSignupSessionTokenFromCookies();
    if (token) await revokeSelfSignupSession(token);

    const response = NextResponse.json({ ok: true });
    response.cookies.set(SELF_SIGNUP_SESSION_COOKIE, "", {
      ...selfSignupSessionCookieOptions,
      maxAge: 0,
    });
    return response;
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function GET() {
  return apiError("invalid_input", "Use POST to sign out.", 405);
}
