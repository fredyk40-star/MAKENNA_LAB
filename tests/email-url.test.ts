import { describe, expect, it } from "vitest";

import { getEmailAppUrl } from "@/lib/auth/email-url";

describe("email link application URL", () => {
  it("uses the configured public URL and removes trailing slashes", () => {
    expect(getEmailAppUrl({
      APP_URL: "https://makenna-lab.example.com/",
      NODE_ENV: "production",
    })).toBe("https://makenna-lab.example.com");
  });

  it("uses Vercel's deployment URL when APP_URL is not set", () => {
    expect(getEmailAppUrl({
      VERCEL_URL: "makenna-preview.vercel.app",
      NODE_ENV: "production",
    })).toBe("https://makenna-preview.vercel.app");
  });

  it("uses localhost only outside production", () => {
    expect(getEmailAppUrl({ NODE_ENV: "development" })).toBe("http://localhost:3000");
    expect(() => getEmailAppUrl({ NODE_ENV: "production" })).toThrow("Set APP_URL");
  });

  it("rejects malformed or non-HTTP application URLs", () => {
    expect(() => getEmailAppUrl({ APP_URL: "makenna.example.com", NODE_ENV: "production" }))
      .toThrow("absolute HTTP or HTTPS URL");
    expect(() => getEmailAppUrl({ APP_URL: "javascript:alert(1)", NODE_ENV: "production" }))
      .toThrow("absolute HTTP or HTTPS URL");
    expect(() => getEmailAppUrl({ APP_URL: "http://makenna.example.com", NODE_ENV: "production" }))
      .toThrow("HTTPS in production");
  });
});
