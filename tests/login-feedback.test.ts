import { describe, expect, it } from "vitest";

import { clearLoginFieldError, loginFailureFeedback } from "@/lib/auth/login-feedback";

const parentOptions = {
  fallback: "Invalid email or password.",
  fieldMap: { email: "email", password: "password" },
  primaryField: "password",
} as const;

describe("loginFailureFeedback", () => {
  it("puts a generic credential failure under the primary field", () => {
    const feedback = loginFailureFeedback(
      { code: "invalid_credentials", message: "Invalid email or password." },
      parentOptions,
    );

    expect(feedback.summary).toBeNull();
    expect(feedback.fields).toEqual({ password: "Invalid email or password." });
    expect(feedback.shake).toBe(true);
  });

  it("maps validation field errors without a banner", () => {
    const feedback = loginFailureFeedback(
      {
        code: "validation_error",
        message: "Check your details.",
        fields: { email: "Enter a valid email address.", password: "Password is required." },
      },
      parentOptions,
    );

    expect(feedback.summary).toBeNull();
    expect(feedback.fields).toEqual({
      email: "Enter a valid email address.",
      password: "Password is required.",
    });
    expect(feedback.shake).toBe(true);
  });

  it("falls back to the primary field for unknown API field names", () => {
    const feedback = loginFailureFeedback(
      { code: "validation_error", fields: { username: "Username is required." } },
      parentOptions,
    );

    expect(feedback.fields).toEqual({ password: "Username is required." });
  });

  it("keeps account-level failures in the summary", () => {
    const feedback = loginFailureFeedback(
      { code: "too_many_attempts", message: "Too many attempts. Try again later." },
      parentOptions,
    );

    expect(feedback.summary).toBe("Too many attempts. Try again later.");
    expect(feedback.fields).toEqual({});
    expect(feedback.shake).toBe(true);
  });

  it("never shakes when the CSRF token could not be initialised", () => {
    const feedback = loginFailureFeedback(
      { code: "csrf_unavailable", message: "Could not initialise the security token. Refresh the page." },
      parentOptions,
    );

    expect(feedback.summary).toBe("Could not initialise the security token. Refresh the page.");
    expect(feedback.fields).toEqual({});
    expect(feedback.shake).toBe(false);
  });

  it("uses the fallback copy when the API returns no message", () => {
    const feedback = loginFailureFeedback(undefined, parentOptions);

    expect(feedback.summary).toBeNull();
    expect(feedback.fields).toEqual({ password: "Invalid email or password." });
    expect(feedback.shake).toBe(true);
  });
});

describe("clearLoginFieldError", () => {
  it("removes only the edited field and leaves the object untouched", () => {
    const errors = { email: "Bad email", password: "Bad password" };
    const next = clearLoginFieldError(errors, "email");

    expect(next).toEqual({ password: "Bad password" });
    expect(errors).toEqual({ email: "Bad email", password: "Bad password" });
  });

  it("returns the same object when the field has no message", () => {
    const errors = { password: "Bad password" };

    expect(clearLoginFieldError(errors, "email")).toBe(errors);
  });
});
