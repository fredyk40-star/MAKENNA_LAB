import { describe, expect, it } from "vitest";

import { tutorFailureDiagnostic } from "@/lib/ai/tutor-diagnostics";

describe("tutor failure diagnostics", () => {
  it("records the stage, known provider and safe HTTP status", () => {
    expect(tutorFailureDiagnostic("moderation", {
      provider: "gemini",
      status: 503,
      details: "http_503",
    })).toBe("stage=moderation;provider=gemini;status=503;detail=http_response");
  });

  it("discards unknown providers and untrusted detail strings", () => {
    expect(tutorFailureDiagnostic("generation", {
      provider: "https://private.example",
      status: 900,
      details: "child prompt and provider response body",
    })).toBe("stage=generation;provider=unknown;status=none;detail=provider_error");
  });

  it("retains a small allowlisted set of non-HTTP provider details", () => {
    expect(tutorFailureDiagnostic("generation", {
      provider: "makenna",
      details: "network_error",
    })).toBe("stage=generation;provider=makenna;status=none;detail=network_error");
  });
});
