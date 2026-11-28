export type AuthErrorCode =
  | "email_taken"
  | "weak_password"
  | "compromised_password"
  | "invalid_credentials"
  | "email_not_verified"
  | "too_many_attempts"
  | "invalid_token"
  | "account_suspended"
  | "unauthorized"
  | "verification_required"
  | "not_configured"
  | "not_found"
  | "invalid_input"
  | "validation_error"
  | "age_ineligible"
  | "pin_reset_required"
  | "username_taken"
  | "provider_error"
  | "internal_error";

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = "AuthError";
    this.code = code;
  }
}
