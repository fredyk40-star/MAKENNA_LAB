import { NextResponse } from "next/server";

import { applyCsrfCookie } from "@/lib/auth/api";
import { issueCsrfToken } from "@/lib/security/csrf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Issues a double-submit CSRF token for subsequent POST requests. */
export async function GET() {
  const token = issueCsrfToken();
  const response = NextResponse.json({ ok: true, csrfToken: token });
  applyCsrfCookie(response, token);
  return response;
}
