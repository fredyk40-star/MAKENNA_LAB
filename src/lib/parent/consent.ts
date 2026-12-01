import "server-only";

import { createHash } from "node:crypto";

export const PARENT_CONSENT_VERSION = "v2";

export const CONSENT_PURPOSES = [
  "learning_progress",
  "ai_tutor_when_enabled",
  "learning_notifications",
] as const;

export const CONSENT_POLICY_HASH = createHash("sha256")
  .update(
    [
      PARENT_CONSENT_VERSION,
      "Store child learning progress and results.",
      "Send child questions to the AI tutor provider only when the parent enables it.",
      "Send learning notifications to the child account.",
      "Parents may withdraw consent and request deletion at any time.",
    ].join("\n"),
  )
  .digest("hex");

export type CurrentParentConsent = {
  status: string | null;
  version: string | null;
  purposes: unknown;
  policyHash: string | null;
  grantedAt: Date | null;
  revokedAt: Date | null;
};

export function hasCurrentParentConsent(consent: CurrentParentConsent): boolean {
  const purposes = Array.isArray(consent.purposes)
    ? consent.purposes.filter((purpose): purpose is string => typeof purpose === "string")
    : [];
  return (
    consent.status === "granted" &&
    consent.version === PARENT_CONSENT_VERSION &&
    consent.grantedAt !== null &&
    consent.revokedAt === null &&
    CONSENT_PURPOSES.every((purpose) => purposes.includes(purpose)) &&
    consent.policyHash === CONSENT_POLICY_HASH
  );
}
