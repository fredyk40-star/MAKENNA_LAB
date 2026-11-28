import "../lib/db/env";

import { and, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { roles, systemSettings, userRoles, users } from "@/lib/db/schema";
import { CHILD_POLICY_SETTING_KEY } from "@/lib/parent/policy";

/**
 * Administrator-only eligibility policy change.
 *
 *   ADMIN_BOOTSTRAP_TOKEN=<secret> npm run admin:set-child-policy -- \
 *     admin@example.com 5 18
 *
 * The public UI can never call this. It requires the out-of-band bootstrap
 * secret and an existing user with the seeded `admin` role.
 */
async function main() {
  const [email, minAgeArg, maxAgeArg] = process.argv.slice(2);
  const secret = process.env.ADMIN_BOOTSTRAP_TOKEN;

  if (!secret || secret.length < 24) {
    throw new Error("ADMIN_BOOTSTRAP_TOKEN must be set to a long random secret.");
  }
  if (!email || !minAgeArg || !maxAgeArg) {
    throw new Error("Usage: npm run admin:set-child-policy -- <admin-email> <minAge> <maxAge>");
  }

  const minAge = Number(minAgeArg);
  const maxAge = Number(maxAgeArg);
  if (!Number.isInteger(minAge) || !Number.isInteger(maxAge) || minAge < 3 || maxAge > 18 || minAge > maxAge) {
    throw new Error("Ages must be integers between 3 and 18, with minAge <= maxAge.");
  }

  const [admin] = await db.select({ id: users.id }).from(users).where(eq(users.email, email.toLowerCase())).limit(1);
  if (!admin) {
    throw new Error("No user exists with that email address.");
  }

  const [assignment] = await db
    .select({ roleId: userRoles.roleId })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(and(eq(userRoles.userId, admin.id), eq(roles.code, "admin")))
    .limit(1);
  if (!assignment) {
    throw new Error("That user is not an administrator.");
  }

  const value = JSON.stringify({ minAge, maxAge, updatedBy: admin.id });
  await db
    .insert(systemSettings)
    .values({ key: CHILD_POLICY_SETTING_KEY, value })
    .onDuplicateKeyUpdate({ set: { value, updatedAt: new Date() } });

  console.log(`Child eligibility policy updated to ages ${minAge}–${maxAge}.`);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("Policy update failed:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
