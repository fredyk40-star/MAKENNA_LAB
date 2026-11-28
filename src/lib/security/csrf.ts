import { generateToken, safeEqual } from "@/lib/security/password";

/**
 * Double-submit CSRF protection for state-changing auth endpoints.
 *
 * The server issues a random token in a SameSite cookie and requires the same
 * value in the `X-CSRF-Token` header. The Origin header is additionally checked
 * against the request host. Cookies are HttpOnly=false only for this token;
 * session cookies remain HttpOnly.
 */

export const CSRF_COOKIE = "makenna_csrf";
export const CSRF_HEADER = "x-csrf-token";
export const CSRF_MAX_AGE = 60 * 60 * 12;

export function issueCsrfToken(): string {
  return generateToken(24);
}

export function validateCsrf(request: Request): boolean {
  const cookieToken = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${CSRF_COOKIE}=`))
    ?.slice(CSRF_COOKIE.length + 1);

  const headerToken = request.headers.get(CSRF_HEADER);

  if (!cookieToken || !headerToken || !safeEqual(cookieToken, headerToken)) {
    return false;
  }

  const origin = request.headers.get("origin");
  if (origin) {
    let originHost: string;
    try {
      originHost = new URL(origin).host;
    } catch {
      return false;
    }
    const host =
      request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
    if (originHost !== host) {
      return false;
    }
  }

  return true;
}
