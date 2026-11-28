import { NextResponse, type NextRequest } from "next/server";

/**
 * Lightweight route protection.
 *
 * The proxy only checks for the presence of the correct session cookie so it
 * can run on the edge. Actual session validity, expiry, status, consent,
 * permissions and age are re-checked against the database inside every student
 * or parent page and API route. Parent and student sessions are deliberately
 * separate cookies.
 */
const PARENT_COOKIE = "makenna_session";
const CHILD_COOKIE = "makenna_child_session";

const PUBLIC_STUDENT_PATHS = new Set(["/student/login", "/api/student/login"]);
const PUBLIC_DEVELOPER_PATHS = new Set([
  "/developer/login",
  "/api/developer/login",
  "/admin-setup",
  "/mfa",
  "/api/auth/mfa/verify",
  "/api/auth/admin-setup/start",
  "/api/auth/admin-setup/confirm",
]);

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (PUBLIC_STUDENT_PATHS.has(path) || PUBLIC_DEVELOPER_PATHS.has(path)) {
    return NextResponse.next();
  }

  const isStudent = path.startsWith("/student") || path.startsWith("/api/student");
  const isDeveloper = path.startsWith("/developer") || path.startsWith("/api/developer");
  const cookie = isStudent ? CHILD_COOKIE : PARENT_COOKIE;
  if (!request.cookies.has(cookie)) {
    if (path.startsWith("/api/developer")) {
      return NextResponse.json(
        { ok: false, error: { code: "unauthorized", message: "Authentication required." } },
        { status: 401 },
      );
    }
    const url = request.nextUrl.clone();
    url.pathname = isStudent ? "/student/login" : isDeveloper ? "/developer/login" : "/login";
    url.search = "";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/parent/:path*",
    "/api/parent/:path*",
    "/student/:path*",
    "/api/student/:path*",
    "/developer/:path*",
    "/api/developer/:path*",
    "/admin-setup",
    "/mfa",
    "/api/auth/mfa/verify",
    "/api/auth/admin-setup/start",
    "/api/auth/admin-setup/confirm",
  ],
};
