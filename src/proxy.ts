import { NextResponse, type NextRequest } from "next/server";

import { getMaintenanceState } from "@/lib/maintenance";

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

/**
 * The student sign-in form and its API are reachable only from a live parent
 * session. This is an optimistic cookie-presence check; the page and route
 * handler re-validate the token, expiry and parent role against the database.
 */
const PARENT_GATED_STUDENT_PATHS = new Set(["/student/login", "/api/student/login"]);
const PUBLIC_CHILD_PATHS = new Set(["/child/login"]);
const PUBLIC_TEACHER_PATHS = new Set(["/teacher/login", "/api/teacher/login"]);
const PUBLIC_DEVELOPER_PATHS = new Set([
  "/developer/login",
  "/api/developer/login",
  "/admin-setup",
  "/mfa",
  "/api/auth/mfa/verify",
  "/api/auth/admin-setup/start",
  "/api/auth/admin-setup/confirm",
]);

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Maintenance mode blocks parents, students and teachers (pages and APIs)
  // while leaving the developer portal reachable so an administrator can turn
  // it back off. Public developer sign-in and MFA paths must stay open too.
  const isDeveloperSurface = path.startsWith("/developer") || path.startsWith("/api/developer");
  if (!isDeveloperSurface && !PUBLIC_DEVELOPER_PATHS.has(path)) {
    const maintenance = await getMaintenanceState();
    if (maintenance.enabled) {
      if (path === "/maintenance") {
        return NextResponse.next();
      }
      if (path.startsWith("/api/")) {
        const response = NextResponse.json(
          {
            ok: false,
            error: { code: "maintenance", message: maintenance.message },
          },
          { status: 503 },
        );
        response.headers.set("Retry-After", "60");
        response.headers.set("Cache-Control", "private, no-store");
        return response;
      }
      const url = request.nextUrl.clone();
      url.pathname = "/maintenance";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  if (PUBLIC_CHILD_PATHS.has(path)) {
    return NextResponse.next();
  }

  // The ABC learning portal is for signed-in children only. As with the student
  // routes, this is an optimistic cookie-presence check; the page re-validates
  // the session against the database.
  if (path.startsWith("/child/abc-learning")) {
    if (request.cookies.has(CHILD_COOKIE)) {
      return NextResponse.next();
    }
    const url = request.nextUrl.clone();
    url.pathname = "/child/login";
    url.search = "";
    url.searchParams.set("error", "session");
    return NextResponse.redirect(url);
  }

  if (PARENT_GATED_STUDENT_PATHS.has(path)) {
    if (request.cookies.has(PARENT_COOKIE)) {
      return NextResponse.next();
    }
    if (path.startsWith("/api/")) {
      return NextResponse.json(
        { ok: false, error: { code: "unauthorized", message: "Sign in as a parent first." } },
        { status: 401, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    const pwaLaunch = request.nextUrl.searchParams.get("pwa") === "1";
    // Keep the PWA flag inside `next` as well as in the standalone parameter so
    // a successful parent sign-in returns to /student/login?pwa=1, not the
    // ungated desktop URL.
    url.searchParams.set("next", pwaLaunch ? `${path}?pwa=1` : path);
    if (pwaLaunch) {
      url.searchParams.set("pwa", "1");
    }
    return NextResponse.redirect(url);
  }

  if (PUBLIC_DEVELOPER_PATHS.has(path) || PUBLIC_TEACHER_PATHS.has(path)) {
    return NextResponse.next();
  }

  const isStudent = path.startsWith("/student") || path.startsWith("/api/student");
  const isTeacher = path.startsWith("/teacher") || path.startsWith("/api/teacher");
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
    url.pathname = isStudent
      ? "/student/login"
      : isDeveloper
        ? "/developer/login"
        : isTeacher
          ? "/teacher/login"
          : "/login";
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
    "/teacher/:path*",
    "/api/teacher/:path*",
    "/child/:path*",
    "/admin-setup",
    "/mfa",
    "/api/auth/mfa/verify",
    "/api/auth/admin-setup/start",
    "/api/auth/admin-setup/confirm",
  ],
};
