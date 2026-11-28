import { NextResponse } from "next/server";

import { csrfGuard } from "@/lib/auth/api";
import { getSessionTokenFromCookies, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { logout } from "@/services/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const guarded = csrfGuard(request);
  if (guarded) {
    return guarded;
  }

  const token = await getSessionTokenFromCookies();
  if (token) {
    await logout(token);
  }

  const response = NextResponse.json({ ok: true, message: "Signed out." });
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
  return response;
}
