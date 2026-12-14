/**
 * Client-safe referral constants and phone formatting.
 *
 * The reward goal is shown in several places (dashboard copy, invite card,
 * claim copy) and the phone number is validated on both the client and the
 * server, so both live here instead of being duplicated.
 */

export const REFERRAL_GOAL = 10;

/**
 * Accepts the shapes offered in the claim form: a Ghana local number
 * (`0XXXXXXXXX`), the same number with the `233` country code, or a generic
 * international `+` number. Returns the canonical value to store, or null.
 */
export function normalizeReferralPhone(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const cleaned = trimmed.replace(/[^\d+]/g, "");

  if (/^0\d{9}$/.test(cleaned)) {
    return "+233" + cleaned.slice(1);
  }
  if (/^233\d{9}$/.test(cleaned)) {
    return "+" + cleaned;
  }
  if (/^\+233\d{9}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^\+\d{8,15}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export function isValidReferralPhone(raw: string): boolean {
  return normalizeReferralPhone(raw) !== null;
}
