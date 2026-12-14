import { describe, expect, it } from "vitest";

import { sanitizeTelemetry, telemetryFromCspReport } from "@/lib/telemetry/events";

describe("sanitizeTelemetry", () => {
  it("accepts a browser error and strips the query string", () => {
    const event = sanitizeTelemetry({
      kind: "error",
      message: "TypeError: boom",
      source: "https://app.test/chunk.js?token=secret",
      pageUrl: "/student/lessons/123?ref=email",
      metadata: { line: 12, column: 4, errorName: "TypeError" },
    });
    expect(event).not.toBeNull();
    expect(event!.kind).toBe("error");
    expect(event!.source).toBe("https://app.test/chunk.js");
    expect(event!.pageUrl).toBe("/student/lessons/123");
    expect(event!.metadata).toEqual({ line: 12, column: 4, errorName: "TypeError" });
  });

  it("drops credential-like metadata keys and unsupported values", () => {
    const event = sanitizeTelemetry({
      kind: "pwa_sync",
      level: "info",
      metadata: { pin: "1234", email: "a@b.c", failed: 2, nested: { secret: "x" } },
    });
    expect(event!.metadata).toEqual({ failed: 2 });
  });

  it("caps long messages and metadata fields", () => {
    const long = "x".repeat(900);
    const metadata = Object.fromEntries(Array.from({ length: 20 }, (_, index) => [`key${index}`, index]));
    const event = sanitizeTelemetry({ kind: "error", message: long, metadata });
    expect(event!.message!.length).toBeLessThanOrEqual(500);
    expect(Object.keys(event!.metadata!).length).toBeLessThanOrEqual(8);
  });

  it("accepts coarse marketing funnel events without form data", () => {
    const event = sanitizeTelemetry({
      kind: "marketing_event",
      level: "info",
      message: "private@example.com",
      source: "private@example.com",
      pageUrl: "/register?next=/dashboard",
      metadata: { event: "signup_complete", target: "parent_signup", email: "private@example.com" },
    });

    expect(event).toMatchObject({
      kind: "marketing_event",
      level: "info",
      message: "signup_complete",
      source: "parent_signup",
      pageUrl: "/register",
      metadata: { event: "signup_complete", target: "parent_signup" },
    });
  });

  it("rejects marketing events with unrecognized values or page paths", () => {
    expect(
      sanitizeTelemetry({
        kind: "marketing_event",
        message: "private@example.com",
        source: "private@example.com",
        pageUrl: "/student/dashboard",
        metadata: { event: "signup_complete", target: "parent_signup", email: "private@example.com" },
      }),
    ).toBeNull();
  });

  it("rejects unknown kinds and non-objects", () => {
    expect(sanitizeTelemetry({ kind: "made_up" })).toBeNull();
    expect(sanitizeTelemetry("hello")).toBeNull();
    expect(sanitizeTelemetry(null)).toBeNull();
  });
});

describe("telemetryFromCspReport", () => {
  it("normalizes a legacy csp-report body", () => {
    const event = telemetryFromCspReport({
      "csp-report": {
        "violated-directive": "script-src 'self'",
        "blocked-uri": "https://evil.test/x.js",
        "document-uri": "https://app.test/student?token=abc",
        disposition: "report",
      },
    });
    expect(event!.kind).toBe("csp_violation");
    expect(event!.pageUrl).toBe("https://app.test/student");
    expect(event!.metadata).toMatchObject({ violatedDirective: "script-src 'self'" });
  });

  it("normalizes a Reporting API entry", () => {
    const event = telemetryFromCspReport({
      type: "csp-violation",
      body: { effectiveDirective: "img-src", blockedURL: "https://cdn.test/a.png", documentURL: "/page" },
    });
    expect(event!.metadata).toMatchObject({ violatedDirective: "img-src" });
  });
});
