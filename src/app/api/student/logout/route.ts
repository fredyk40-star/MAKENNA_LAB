import { NextResponse } from "next/server";

import { csrfGuard } from "@/lib/auth/api";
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

  const token = await getChildSessionTokenFromCookies().catch(() => null);
  if (token) {
    try {
      await logoutStudent(token);
    } catch (error) {
      // Revoking the database row is best-effort. The cookie must still be
      // cleared so a transient database failure cannot keep a child signed in.
      console.error("[student-logout] session revoke failed", error);
    }
  }

  const response = NextResponse.json({ ok: true, message: "Signed out." });
  response.cookies.set(CHILD_SESSION_COOKIE, "", { ...childSessionCookieOptions, maxAge: 0 });
  return response;
}
