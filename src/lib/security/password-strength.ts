/**
 * Pure password-strength helpers shared by the registration UI and the server.
 *
 * This module has no Node-only imports so it is safe to bundle into client
 * components. Actual hashing lives in `./password` (server-only).
 */

// Passwords that satisfy the length/complexity rules but are still trivially
// guessable. A remote breach check complements this list on the server.
const COMMON_PASSWORDS = new Set([
  "password123", "Password123!", "Password123?", "Admin123!", "Welcome123!",
  "Qwerty123!", "Letmein123!", "Iloveyou1!", "123456789!", "Abc123456!",
  "Makenna123!", "MakennaLab1!", "Primary123!", "Sunshine123!", "Princess123!",
  "Password1!", "Password1234!", "Child1234!", "School1234!", "Ghana1234!",
]);

export function isCommonPassword(password: string): boolean {
  return COMMON_PASSWORDS.has(password) || COMMON_PASSWORDS.has(password.toLowerCase());
}

export type PasswordStrength = {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Very weak" | "Weak" | "Fair" | "Good" | "Strong";
  checks: {
    length: boolean;
    mixedCase: boolean;
    number: boolean;
    special: boolean;
    longEnough: boolean;
    notCommon: boolean;
  };
  valid: boolean;
};

/** Client-safe strength evaluation. */
export function evaluatePasswordStrength(password: string): PasswordStrength {
  const checks = {
    length: password.length >= 12,
    mixedCase: /[a-z]/.test(password) && /[A-Z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
    longEnough: password.length >= 16,
    notCommon: password.length > 0 && !isCommonPassword(password),
  };

  const passed = Object.values(checks).filter(Boolean).length;
  const score = Math.max(0, Math.min(4, passed - 2)) as PasswordStrength["score"];
  const labels: PasswordStrength["label"][] = [
    "Very weak",
    "Weak",
    "Fair",
    "Good",
    "Strong",
  ];

  return {
    score,
    label: labels[score],
    checks,
    valid:
      checks.length &&
      checks.mixedCase &&
      checks.number &&
      checks.special &&
      checks.notCommon,
  };
}
