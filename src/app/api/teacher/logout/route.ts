import { NextResponse } from "next/server";

import { authErrorResponse, csrfGuard } from "@/lib/auth/api";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { getSessionTokenFromCookies } from "@/lib/auth/session";
import { logoutTeacher } from "@/services/teacher-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const guarded = csrfGuard(request);
  if (guarded) return guarded;
  try {
    const token = await getSessionTokenFromCookies();
    if (token) await logoutTeacher(token);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
    return response;
  } catch (error) {
    return authErrorResponse(error);
  }
}
