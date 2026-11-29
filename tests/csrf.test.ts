import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { CSRF_COOKIE, CSRF_HEADER, issueCsrfToken, validateCsrf } from "@/lib/security/csrf";

function csrfRequest(
  origin: string,
  cookieToken: string,
  headerToken = cookieToken,
  url = "http://localhost:3200/api/auth/login",
) {
  return new Request(url, {
    method: "POST",
    headers: {
      origin,
      [CSRF_HEADER]: headerToken,
      cookie: `${CSRF_COOKIE}=${encodeURIComponent(cookieToken)}`,
    },
  });
}

const savedEnv = {
  NODE_ENV: process.env.NODE_ENV,
  APP_URL: process.env.APP_URL,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
  VERCEL_URL: process.env.VERCEL_URL,
};

beforeEach(() => {
  // Reproduce `next start`: NODE_ENV=production with APP_URL pointing at the
  // deployed site while the browser sends a loopback Origin.
  process.env.NODE_ENV = "production";
  process.env.APP_URL = "https://makenna-lab.vercel.app";
  delete process.env.NEXT_PUBLIC_APP_URL;
  delete process.env.ALLOWED_ORIGINS;
  delete process.env.VERCEL_URL;
});

afterEach(() => {
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("validateCsrf on a local production server", () => {
  it("accepts a matching token from a loopback Origin on any local port", () => {
    const token = issueCsrfToken();
    expect(validateCsrf(csrfRequest("http://localhost:3200", token))).toBe(true);
    expect(
      validateCsrf(
        csrfRequest("http://127.0.0.1:3100", token, token, "http://127.0.0.1:3100/api/auth/login"),
      ),
    ).toBe(true);
  });

  it("still accepts the configured production Origin", () => {
    const token = issueCsrfToken();
    expect(validateCsrf(csrfRequest("https://makenna-lab.vercel.app", token))).toBe(true);
  });

  it("rejects an Origin that is neither configured nor loopback", () => {
    const token = issueCsrfToken();
    expect(validateCsrf(csrfRequest("https://attacker.example", token))).toBe(false);
  });

  it("rejects a token that does not match the cookie", () => {
    const token = issueCsrfToken();
    expect(validateCsrf(csrfRequest("http://localhost:3200", token, issueCsrfToken()))).toBe(false);
    expect(validateCsrf(csrfRequest("http://localhost:3200", token, ""))).toBe(false);
  });

  it("rejects a missing Origin header", () => {
    const token = issueCsrfToken();
    const request = new Request("http://localhost:3200/api/auth/login", {
      method: "POST",
      headers: {
        [CSRF_HEADER]: token,
        cookie: `${CSRF_COOKIE}=${encodeURIComponent(token)}`,
      },
    });
    expect(validateCsrf(request)).toBe(false);
  });
});
