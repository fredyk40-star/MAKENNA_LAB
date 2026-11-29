import "server-only";

import argon2 from "argon2";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { isCommonPassword } from "./password-strength";

/**
 * Password hashing and token utilities.
 *
 * Passwords are only ever stored as Argon2id hashes. Raw passwords never leave
 * the request handler and are never written to logs or responses.
 */

const ARGON2_OPTIONS: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

/**
 * Child PINs are low-entropy by nature, so they use a slightly higher Argon2id
 * time cost than account passwords. Only the hash is ever persisted.
 */
const PIN_ARGON2_OPTIONS: argon2.HashOptions = {
  ...ARGON2_OPTIONS,
  timeCost: 3,
};

export async function hashPin(pin: string): Promise<string> {
  return argon2.hash(pin, PIN_ARGON2_OPTIONS);
}

export async function verifyPin(hash: string, pin: string): Promise<boolean> {
  return verifyPassword(hash, pin);
}

/** Fixed dummy Argon2id hash used to equalise timing for unknown accounts. */
export const DUMMY_PASSWORD_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$pBJaN2Rqazaebw2ob55SuQ$oLLlINBJzR82YTjDYZjdfheMBDlCRpOsODse2lKKdx0";

/** PIN-cost dummy hash used to equalise timing for unknown student usernames. */
export const DUMMY_PIN_HASH =
  "$argon2id$v=19$m=19456,t=3,p=1$otpwF3JsSm7qWmA+8ZyNUQ$rgZpprfYHiB/uqzgOWsWvy8Ojg22C2VNZ46449E92Us";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/**
 * Checks the HIBP k-anonymity range API. Only the first 5 characters of the
 * SHA-1 digest leave the server. Network failures fail open by design; this is
 * a best-effort additional check, never the sole password policy.
 * Enabled by default in production; set PASSWORD_BREACH_CHECK=0 only for an
 * explicit, documented exception (for example a network-isolated test run).
 */
export async function isCompromisedPassword(password: string): Promise<boolean> {
  const disabled =
    process.env.PASSWORD_BREACH_CHECK === "0" ||
    (process.env.NODE_ENV !== "production" && process.env.PASSWORD_BREACH_CHECK !== "1");
  if (disabled) return false;

  if (isCommonPassword(password)) {
    return true;
  }

  const digest = createHash("sha1").update(password).digest("hex").toUpperCase();
  const prefix = digest.slice(0, 5);

  try {
    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      signal: AbortSignal.timeout(3000),
      headers: { "User-Agent": "MAKENNA-LAB-password-check" },
    });
    if (!response.ok) {
      return false;
    }
    const body = await response.text();
    const suffix = digest.slice(5);
    return body.split("\n").some((line) => line.trim().split(":")[0] === suffix);
  } catch {
    return false;
  }
}

export function safeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) {
    return false;
  }
  return timingSafeEqual(aBuf, bBuf);
}
