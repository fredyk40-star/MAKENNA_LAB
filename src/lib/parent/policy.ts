import "server-only";

import { eq } from "drizzle-orm";

import { DEFAULT_MAX_AGE, DEFAULT_MIN_AGE } from "@/lib/parent/age";
import { db } from "@/lib/db";
import { systemSettings } from "@/lib/db/schema";

/**
 * Eligibility policy. The default supports ages 5–15. Only an administrator
 * may change it, through the secret-gated `npm run admin:set-child-policy`
 * script, which writes this exact system setting.
 */
export const CHILD_POLICY_SETTING_KEY = "child_eligibility_policy";

export type EligibilityPolicy = {
  minAge: number;
  maxAge: number;
  updatedBy: string | null;
};

export const DEFAULT_POLICY: EligibilityPolicy = {
  minAge: DEFAULT_MIN_AGE,
  maxAge: DEFAULT_MAX_AGE,
  updatedBy: null,
};

export async function getEligibilityPolicy(): Promise<EligibilityPolicy> {
  const [row] = await db
    .select({ value: systemSettings.value })
    .from(systemSettings)
    .where(eq(systemSettings.key, CHILD_POLICY_SETTING_KEY))
    .limit(1);

  if (!row) return DEFAULT_POLICY;

  try {
    const parsed = JSON.parse(row.value) as Partial<EligibilityPolicy>;
    if (
      typeof parsed.minAge !== "number" ||
      typeof parsed.maxAge !== "number" ||
      !Number.isInteger(parsed.minAge) ||
      !Number.isInteger(parsed.maxAge) ||
      parsed.minAge < 3 || parsed.maxAge > 18 || parsed.minAge > parsed.maxAge
    ) {
      return DEFAULT_POLICY;
    }
    return {
      minAge: parsed.minAge,
      maxAge: parsed.maxAge,
      updatedBy: typeof parsed.updatedBy === "string" ? parsed.updatedBy : null,
    };
  } catch {
    return DEFAULT_POLICY;
  }
}

export function assertAgeEligible(
  age: number,
  policy: EligibilityPolicy,
  options: { kgClass?: boolean } = {},
): void {
  // KG1 is blueprinted from age 4. Keep the global policy unchanged and allow
  // age 4 only for a child explicitly linked to a seeded KG class.
  const minAge = options.kgClass ? Math.min(policy.minAge, 4) : policy.minAge;
  if (age < minAge || age > policy.maxAge) {
    throw new Error(
      `Age ${age} is outside the supported range (${minAge}–${policy.maxAge}).`,
    );
  }
}
