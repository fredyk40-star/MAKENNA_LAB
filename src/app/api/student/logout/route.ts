import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard } from "@/lib/auth/api";
import {
  CHILD_SESSION_COOKIE,
  childSessionCookieOptions,
  getChildSessionTokenFromCookies,
} from "@/lib/auth/child-session";
import { logoutStudent } from "@/services/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const guarded = csrfGuard(request);
  if (guarded) return guarded;

  try {
    const token = await getChildSessionTokenFromCookies();
    if (token) {
      await logoutStudent(token);
    }
    const response = NextResponse.json({ ok: true, message: "Signed out." });
    response.cookies.set(CHILD_SESSION_COOKIE, "", { ...childSessionCookieOptions, maxAge: 0 });
    return response;
  } catch (error) {
    return authErrorResponse(error);
  }
}
