import { AuthError } from "@/lib/auth/errors";

import type { StudentIdentity } from "./dto";

/** Shared student access checks used by every learning domain. */
export function assertPermission(identity: StudentIdentity, key: keyof StudentIdentity["permissions"]): void {
  if (!identity.permissions[key]) {
    throw new AuthError("unauthorized", "Your parent has disabled this learning area.");
  }
}

export function assertVisible(identity: StudentIdentity, minAge: number, maxAge: number): void {
  if (identity.ageYears < minAge || identity.ageYears > maxAge) {
    throw new AuthError("not_found", "This activity is not available for your age group.");
  }
}
