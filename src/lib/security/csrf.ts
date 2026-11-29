import { generateToken, safeEqual } from "@/lib/security/password";

/**
 * Double-submit CSRF protection for state-changing endpoints.
 *
 * The server issues a random token in a SameSite cookie and requires the same
 * value in the `X-CSRF-Token` header. Origin is checked against explicit
 * canonical origins from APP_URL / ALLOWED_ORIGINS (never against a spoofable
 * forwarded-host header). Loopback origins are allowed as well so a local
 * `next start` run works even when NODE_ENV=production and APP_URL points at the
 * deployed site. Deployed origins still fail closed without an allow-list.
 */

export const CSRF_COOKIE = "makenna_csrf";
export const CSRF_HEADER = "x-csrf-token";
export const CSRF_MAX_AGE = 60 * 60 * 12;

export function issueCsrfToken(): string {
  return generateToken(24);
}

function canonicalOrigin(value: string | undefined | null): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (!/^https?:$/.test(url.protocol)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function isLoopbackHost(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "[::1]"
  );
}

/**
 * A local production run (`npm run build && npm run start`) sets NODE_ENV to
 * production while the browser still sends a loopback Origin, and APP_URL may
 * point at the deployed site. Loopback pages cannot be controlled by a remote
 * site, so allow loopback origins on any local port in addition to the
 * configured deployment origins. Non-loopback request hosts are never trusted
 * from the request itself; they must appear in the configured allow-list.
 */
function addLoopbackOrigins(origins: Set<string>, request: Request): void {
  try {
    const requestUrl = new URL(request.url);
    if (!isLoopbackHost(requestUrl.hostname)) return;
    const port = requestUrl.port ? `:${requestUrl.port}` : "";
    for (const scheme of ["http", "https"]) {
      origins.add(`${scheme}://localhost${port}`);
      origins.add(`${scheme}://127.0.0.1${port}`);
    }
  } catch {
    // Ignore malformed request URLs; configured origins remain authoritative.
  }
}

function allowedOrigins(request: Request): Set<string> {
  const candidates = [
    process.env.APP_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.ALLOWED_ORIGINS,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
  ];
  const origins = new Set<string>();
  for (const candidate of candidates) {
    for (const part of (candidate ?? "").split(",")) {
      const origin = canonicalOrigin(part);
      if (origin) origins.add(origin);
    }
  }

  addLoopbackOrigins(origins, request);

  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3000");
    const requestOrigin = canonicalOrigin(request.url);
    if (requestOrigin) origins.add(requestOrigin);
  }
  return origins;
}

function cookieValue(request: Request, name: string): string | null {
  const raw = request.headers.get("cookie");
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return rest.join("=");
      }
    }
  }
  return null;
}

export function validateCsrf(request: Request): boolean {
  const cookieToken = cookieValue(request, CSRF_COOKIE);
  const headerToken = request.headers.get(CSRF_HEADER);
  if (!cookieToken || !headerToken || !safeEqual(cookieToken, headerToken)) {
    return false;
  }

  const origin = canonicalOrigin(request.headers.get("origin"));
  if (!origin) {
    return false;
  }
  return allowedOrigins(request).has(origin);
}
