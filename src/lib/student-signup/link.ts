/**
 * Pure helpers for linking a Supabase self-signup account into the MySQL
 * learning schema. Safe to import from tests; no database or server-only
 * imports live here.
 */

export const SELF_SIGNUP_GUARDIAN_DOMAIN = "students.makennalab.local";

export function isSelfSignupGuardianEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(`@${SELF_SIGNUP_GUARDIAN_DOMAIN}`);
}

/** Child settings keys used to identify and trace a self-signup profile. */
export const SELF_SIGNUP_SOURCE_KEY = "student_account_source";
export const SELF_SIGNUP_ID_KEY = "student_supabase_id";

/**
 * A stable, non-deliverable email for the synthetic guardian account that owns
 * the MySQL child profile. Self-signup learners have no parent, but the MySQL
 * schema requires a parent profile, so each learner gets an isolated guardian
 * that nobody can sign in as.
 */
export function selfSignupGuardianEmail(accountId: string): string {
  const safe =
    accountId
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 36) || "unknown";
  return `self-signup+${safe}@${SELF_SIGNUP_GUARDIAN_DOMAIN}`;
}

/** Interests are stored as a JSON array in `children.learning_interests`. */
export function selfSignupLearningInterestsJson(interests: readonly string[]): string {
  return JSON.stringify([...new Set(interests)]);
}

/**
 * `children.school_class` is the readable label, capped at the column length.
 * The teacher-portal `classId` is intentionally handled separately so a learner
 * is only visible to teachers of the class they explicitly chose.
 */
export function selfSignupSchoolClass(displayClass: string, className: string | null): string {
  const candidate = (className ?? displayClass).trim() || displayClass.trim() || "Unassigned";
  return candidate.slice(0, 80);
}
