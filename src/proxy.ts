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

const PUBLIC_STUDENT_PATHS = new Set([
  "/student/login",
  "/api/student/login",
  "/student/welcome",
  "/api/student/account/logout",
]);

/**
 * Self-signup lives outside the MySQL child session by design. Its pages and
 * API routes are public at the proxy layer; each handler/page validates the
 * Supabase session itself.
 */
function isPublicStudentPath(path: string): boolean {
  return (
    PUBLIC_STUDENT_PATHS.has(path) ||
    path === "/student/signup" ||
    path.startsWith("/student/signup/") ||
    path.startsWith("/api/student/signup")
  );
}
const PUBLIC_CHILD_PATHS = new Set(["/child/login"]);
const PUBLIC_TEACHER_PATHS = new Set(["/teacher/login", "/api/teacher/login"]);
const PUBLIC_DEVELOPER_PATHS = new Set([
  "/developer/login",
  "/developer/mfa",
  "/api/developer/login",
  "/developer/manifest.webmanifest",
  "/developer/sw.js",
  "/admin-setup",
  "/mfa",
  "/api/auth/mfa/verify",
  "/api/auth/admin-setup/start",
  "/api/auth/admin-setup/confirm",
]);

function isPublicDeveloperPath(path: string): boolean {
  return PUBLIC_DEVELOPER_PATHS.has(path) || path.startsWith("/developer/icons/");
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Maintenance mode blocks parents, students and teachers (pages and APIs)
  // while leaving the developer portal reachable so an administrator can turn
  // it back off. Public sign-in, MFA, and PWA assets must stay open too.
  const isDeveloperSurface = path.startsWith("/developer") || path.startsWith("/api/developer");
  if (!isDeveloperSurface && !isPublicDeveloperPath(path)) {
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

  // Child portal routes use the child session, never the parent session.
  // Page layouts and API handlers still validate the session against the DB.
  if (path.startsWith("/child/")) {
    if (PUBLIC_CHILD_PATHS.has(path)) {
      return NextResponse.next();
    }
    if (request.cookies.has(CHILD_COOKIE)) {
      return NextResponse.next();
    }
    const url = request.nextUrl.clone();
    url.pathname = "/child/login";
    url.search = "";
    url.searchParams.set("error", "session");
    return NextResponse.redirect(url);
  }

  if (
    isPublicStudentPath(path) ||
    isPublicDeveloperPath(path) ||
    PUBLIC_TEACHER_PATHS.has(path)
  ) {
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
