/**
 * Shared mapping from an auth API failure to inline field messages.
 *
 * Every sign-in surface (parent, child, student, teacher, developer, MFA) has
 * the same response shape, so the rules for "which field was wrong?" and
 * "should the card shake?" live here instead of in each form.
 */

export type LoginFieldName = "email" | "password" | "username" | "pin" | "code";

export type LoginFieldErrors = Partial<Record<LoginFieldName, string>>;

/** The `error` object returned by the login route handlers. */
export type LoginFailure = {
  code?: string;
  message?: string;
  fields?: Record<string, string>;
};

export type LoginFeedback = {
  /** Page-level alert copy, or null when the message is shown under a field. */
  summary: string | null;
  fields: LoginFieldErrors;
  /** Credential failures shake the card; setup/transport failures do not. */
  shake: boolean;
};

export type LoginFeedbackOptions = {
  fallback: string;
  /** API field name → form field. Unmapped names fall back to `primaryField`. */
  fieldMap: Partial<Record<string, LoginFieldName>>;
  /** Field that carries a generic "incorrect credentials" message. */
  primaryField: LoginFieldName;
};

/** Account-level failures belong in the page alert, not under an input. */
const SUMMARY_CODES = new Set([
  "too_many_attempts",
  "account_suspended",
  "not_configured",
  "provider_error",
  "internal_error",
  "invalid_input",
  "csrf_unavailable",
]);

/** Not a login attempt at all: never shake for a missing security token. */
const NO_SHAKE_CODES = new Set(["csrf_unavailable"]);

export function loginFailureFeedback(
  error: LoginFailure | undefined,
  { fallback, fieldMap, primaryField }: LoginFeedbackOptions,
): LoginFeedback {
  const message = error?.message?.trim() || fallback;
  const fields: LoginFieldErrors = {};

  for (const [name, fieldMessage] of Object.entries(error?.fields ?? {})) {
    if (!fieldMessage) continue;
    const target = fieldMap[name] ?? primaryField;
    fields[target] ??= fieldMessage;
  }

  const hasFieldMessage = Object.keys(fields).length > 0;
  const code = error?.code;
  let summary: string | null = null;

  if (!hasFieldMessage) {
    // Wrong credentials intentionally share one generic message, so the most
    // likely field carries it instead of a detached banner.
    if (code && SUMMARY_CODES.has(code)) {
      summary = message;
    } else {
      fields[primaryField] = message;
    }
  }

  return {
    summary,
    fields,
    shake: !NO_SHAKE_CODES.has(code ?? ""),
  };
}

/** Drops one field's message when someone edits that input. */
export function clearLoginFieldError(
  errors: LoginFieldErrors,
  field: LoginFieldName,
): LoginFieldErrors {
  if (errors[field] === undefined) return errors;
  const next = { ...errors };
  delete next[field];
  return next;
}
