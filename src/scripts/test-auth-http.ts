import "../lib/db/env";

import assert from "node:assert/strict";

import { eq, like, or } from "drizzle-orm";

import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { registerParent, requestPasswordReset, verifyEmail } from "@/services/auth";

// Never send real email from automated tests; capture preview links instead.
process.env.EMAIL_PREVIEW_LINKS = "1";

/**
 * End-to-end HTTP checks against a running dev server.
 *
 *   npm run dev -- -p 3100
 *   TEST_BASE_URL=http://localhost:3100 npm run test:auth:http
 */
const base = process.env.TEST_BASE_URL ?? "http://localhost:3100";
const suffix = Date.now().toString(36);
const email = `http-test-${suffix}@example.com`;
const password = "Cobalt-Lion-31!Lab";
const newPassword = "Crimson-Fox-58!Lab";

class Jar {
  private values = new Map<string, string>();

  absorb(response: Response): void {
    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(";");
      const index = pair.indexOf("=");
      if (index > -1) {
        this.values.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
      }
    }
  }

  header(): string {
    return [...this.values].map(([name, value]) => `${name}=${value}`).join("; ");
  }
}

async function captureLink(run: () => Promise<unknown>): Promise<string> {
  const original = console.warn;
  const lines: string[] = [];
  console.warn = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };
  try {
    await run();
  } finally {
    console.warn = original;
  }
  const line = lines.find((value) => value.includes("Link: "));
  assert.ok(line, "Expected a development email link");
  const token = new URL(line.split("Link: ")[1]!.trim()).searchParams.get("token");
  assert.ok(token);
  return token;
}

async function post(
  jar: Jar,
  path: string,
  body: unknown,
  csrfToken?: string,
): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (jar.header()) {
    headers.Cookie = jar.header();
  }
  if (csrfToken) {
    headers["X-CSRF-Token"] = csrfToken;
  }
  return fetch(`${base}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    redirect: "manual",
  });
}

async function main() {
  console.log("Running Phase 4 HTTP tests…\n");

  await db
    .delete(users)
    .where(or(like(users.email, "http-test-%"), like(users.email, "http-reset-%")));

  // 1. CSRF cookie is HttpOnly and SameSite=Lax.
  const csrfResponse = await fetch(`${base}/api/auth/csrf`, { redirect: "manual" });
  assert.equal(csrfResponse.status, 200);
  const setCookies = csrfResponse.headers.getSetCookie().join(" | ");
  assert.match(setCookies, /makenna_csrf=/);
  assert.match(setCookies, /HttpOnly/i);
  assert.match(setCookies, /SameSite=Lax/i);
  const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string };
  const jar = new Jar();
  jar.absorb(csrfResponse);
  console.log("✓ CSRF cookie is HttpOnly + SameSite=Lax");

  // 2. State-changing POST without CSRF token is rejected.
  const noCsrf = await post(jar, "/api/auth/register", {
    fullName: "No Csrf",
    email: `no-csrf-${suffix}@example.com`,
    password,
    confirmPassword: password,
    acceptTerms: true,
    guardianConfirmation: true,
    privacyConsent: true,
  });
  assert.equal(noCsrf.status, 403);
  console.log("✓ CSRF-protected endpoints reject requests without the token");

  // 3. Create and verify an account via the service layer, then exercise HTTP login.
  const verificationToken = await captureLink(() =>
    registerParent({
      fullName: "HTTP Test Parent",
      email,
      password,
      confirmPassword: password,
      acceptTerms: true,
      guardianConfirmation: true,
      privacyConsent: true,
    }),
  );
  await verifyEmail(verificationToken);

  // 4. Invalid login is generic; does not set a session cookie.
  const badLogin = await post(jar, "/api/auth/login", { email, password: "Wrong-Pass-99!Lab" }, csrfToken);
  assert.equal(badLogin.status, 400);
  const badBody = (await badLogin.json()) as { error: { message: string } };
  assert.equal(badBody.error.message, "Invalid email or password.");
  assert.equal(badLogin.headers.getSetCookie().length, 0);
  console.log("✓ invalid login returns a generic error and no session cookie");

  // 5. Successful login sets a Secure-ready HttpOnly session cookie.
  const login = await post(jar, "/api/auth/login", { email, password }, csrfToken);
  assert.equal(login.status, 200);
  const loginCookies = login.headers.getSetCookie().join(" | ");
  assert.match(loginCookies, /makenna_session=/);
  assert.match(loginCookies, /HttpOnly/i);
  assert.match(loginCookies, /SameSite=Lax/i);
  assert.match(loginCookies, /Path=\//);
  const loginBody = (await login.json()) as { user: Record<string, unknown> };
  assert.ok(!("passwordHash" in loginBody.user));
  jar.absorb(login);
  console.log("✓ login sets an HttpOnly SameSite session cookie; no hash in response");

  // 6. Authenticated request succeeds.
  const me = await fetch(`${base}/api/auth/me`, {
    headers: { Cookie: jar.header() },
    redirect: "manual",
  });
  assert.equal(me.status, 200);
  console.log("✓ authenticated /api/auth/me returns the current user");

  // 7. Password reset through HTTP, then old session is invalid.
  const resetToken = await captureLink(() => requestPasswordReset(email));
  const reset = await post(jar, "/api/auth/reset-password", {
    token: resetToken,
    password: newPassword,
    confirmPassword: newPassword,
  }, csrfToken);
  assert.equal(reset.status, 200);
  const afterReset = await fetch(`${base}/api/auth/me`, {
    headers: { Cookie: jar.header() },
    redirect: "manual",
  });
  assert.equal(afterReset.status, 401);
  console.log("✓ HTTP password reset succeeds and revokes the active session");

  // 8. Logout clears the cookie and invalidates the session.
  const relogin = await post(jar, "/api/auth/login", { email, password: newPassword }, csrfToken);
  assert.equal(relogin.status, 200);
  jar.absorb(relogin);
  const logoutResponse = await post(jar, "/api/auth/logout", {}, csrfToken);
  assert.equal(logoutResponse.status, 200);
  jar.absorb(logoutResponse);
  const afterLogout = await fetch(`${base}/api/auth/me`, {
    headers: { Cookie: jar.header() },
    redirect: "manual",
  });
  assert.equal(afterLogout.status, 401);
  console.log("✓ logout clears the session and /api/auth/me returns 401");

  // 9. Unauthenticated page and API access are rejected.
  const anonymousMe = await fetch(`${base}/api/auth/me`, { redirect: "manual" });
  assert.equal(anonymousMe.status, 401);
  const dashboard = await fetch(`${base}/dashboard`, { redirect: "manual" });
  assert.equal(dashboard.status, 307);
  assert.match(dashboard.headers.get("location") ?? "", /\/login\?next=%2Fdashboard/);
  console.log("✓ unauthenticated API and dashboard access is rejected/redirected");

  // 10. CSRF token reuse with mismatched cookie is rejected.
  const mismatchedJar = new Jar();
  const otherCsrf = await fetch(`${base}/api/auth/csrf`, { redirect: "manual" });
  mismatchedJar.absorb(otherCsrf);
  const forged = await post(mismatchedJar, "/api/auth/logout", {}, csrfToken);
  // The cookie and header tokens come from different CSRF issues, so this fails.
  assert.equal(forged.status, 403);
  console.log("✓ CSRF validation compares the cookie and header token");

  await db.delete(users).where(eq(users.email, email));

  console.log("\nAll Phase 4 HTTP tests passed.");
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("\nHTTP test failed:", error);
    process.exit(1);
  });
