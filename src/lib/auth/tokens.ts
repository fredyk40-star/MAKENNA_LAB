import "server-only";

import { and, eq, gt, isNull } from "drizzle-orm";

import { db } from "@/lib/db";
import { emailVerifications, passwordResets } from "@/lib/db/schema";
import { generateToken, hashToken } from "@/lib/security/password";

/** Single-use email verification tokens, stored only as SHA-256 hashes. */
const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;

export async function createEmailVerification(
  userId: string,
  email: string,
): Promise<string> {
  const token = generateToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + VERIFICATION_TTL_MS);

  await db.transaction(async (tx) => {
    await tx
      .update(emailVerifications)
      .set({ verifiedAt: new Date() })
      .where(
        and(eq(emailVerifications.userId, userId), isNull(emailVerifications.verifiedAt)),
      );

    await tx.insert(emailVerifications).values({
      userId,
      email,
      tokenHash,
      expiresAt,
    });
  });

  return token;
}

export async function findValidVerification(token: string) {
  const tokenHash = hashToken(token);
  const [row] = await db
    .select()
    .from(emailVerifications)
    .where(
      and(
        eq(emailVerifications.tokenHash, tokenHash),
        isNull(emailVerifications.verifiedAt),
        gt(emailVerifications.expiresAt, new Date()),
      ),
    )
    .limit(1);

  return row ?? null;
}

export async function markVerificationUsed(id: string, userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .update(emailVerifications)
      .set({ verifiedAt: new Date() })
      .where(eq(emailVerifications.id, id));

    await tx
      .update(emailVerifications)
      .set({ verifiedAt: new Date() })
      .where(
        and(
          eq(emailVerifications.userId, userId),
          isNull(emailVerifications.verifiedAt),
        ),
      );
  });
}

export async function createPasswordReset(userId: string): Promise<string> {
  const token = generateToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + RESET_TTL_MS);

  await db.transaction(async (tx) => {
    await tx
      .update(passwordResets)
      .set({ usedAt: new Date() })
      .where(and(eq(passwordResets.userId, userId), isNull(passwordResets.usedAt)));

    await tx.insert(passwordResets).values({ userId, tokenHash, expiresAt });
  });

  return token;
}

export async function findValidPasswordReset(token: string) {
  const tokenHash = hashToken(token);
  const [row] = await db
    .select()
    .from(passwordResets)
    .where(
      and(
        eq(passwordResets.tokenHash, tokenHash),
        isNull(passwordResets.usedAt),
        gt(passwordResets.expiresAt, new Date()),
      ),
    )
    .limit(1);

  return row ?? null;
}

export async function markPasswordResetUsed(id: string, userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .update(passwordResets)
      .set({ usedAt: new Date() })
      .where(eq(passwordResets.id, id));

    await tx
      .update(passwordResets)
      .set({ usedAt: new Date() })
      .where(and(eq(passwordResets.userId, userId), isNull(passwordResets.usedAt)));
  });
}
