import "server-only";

import { eq } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { roles, userRoles, users } from "@/lib/db/schema";
import { hashPassword, isCompromisedPassword, safeEqual, verifyPassword } from "@/lib/security/password";
import { registrationSchema } from "@/lib/validation/auth";

/**
 * Out-of-band administrator provisioning.
 *
 * Public registration can only ever assign the `parent` role. Creating an
 * administrator requires the ADMIN_BOOTSTRAP_TOKEN secret held by the operator,
 * and is intentionally not exposed through any HTTP endpoint.
 */
export async function bootstrapAdmin(input: {
  bootstrapToken: string;
  email: string;
  password: string;
  fullName: string;
}): Promise<{ userId: string; email: string }> {
  const expected = process.env.ADMIN_BOOTSTRAP_TOKEN;
  if (!expected || !safeEqual(expected, input.bootstrapToken)) {
    throw new AuthError("unauthorized", "Invalid administrator bootstrap token.");
  }

  if (await isCompromisedPassword(input.password)) {
    throw new AuthError("compromised_password", "Choose a password that is not known to be compromised.");
  }

  const parsed = registrationSchema.safeParse({
    fullName: input.fullName,
    email: input.email,
    password: input.password,
    confirmPassword: input.password,
    acceptTerms: true,
    guardianConfirmation: true,
    privacyConsent: true,
  });
  if (!parsed.success) {
    throw new AuthError("weak_password", "Administrator credentials do not meet the password policy.");
  }

  const [adminRole] = await db.select().from(roles).where(eq(roles.code, "admin")).limit(1);
  if (!adminRole) {
    throw new AuthError("not_configured", "Admin role has not been seeded. Run npm run db:seed.");
  }

  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, parsed.data.email))
    .limit(1);

  let userId: string;
  if (existing) {
    if (!(await verifyPassword(existing.passwordHash, parsed.data.password))) {
      throw new AuthError("unauthorized", "The account password does not match.");
    }
    userId = existing.id;
  } else {
    const passwordHash = await hashPassword(parsed.data.password);
    const [inserted] = await db
      .insert(users)
      .values({
        email: parsed.data.email,
        passwordHash,
        fullName: parsed.data.fullName,
        status: "active",
        emailVerifiedAt: new Date(),
      })
      .$returningId();
    userId = inserted.id;
  }

  await db
    .insert(userRoles)
    .values({ userId, roleId: adminRole.id })
    .onDuplicateKeyUpdate({ set: { assignedAt: new Date() } });

  return { userId, email: parsed.data.email };
}
