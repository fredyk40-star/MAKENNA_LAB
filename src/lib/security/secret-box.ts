import "server-only";

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

/**
 * Local authenticated encryption for MFA secrets at rest.
 *
 * The application still treats the database as untrusted; only the derived key
 * from AUTH_SECRET can decrypt a stored secret. No key material is ever sent to
 * the browser.
 */
const ALGORITHM = "aes-256-gcm";
const VERSION = "v1";
const SALT = "makenna-lab-super-admin-mfa-v1";
const VALUE_SALT = "makenna-lab-sensitive-values-v1";

function keyFor(salt: string): Buffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET must be at least 16 characters to encrypt stored secrets.");
  }
  return scryptSync(secret, salt, 32);
}

function key(): Buffer {
  return keyFor(SALT);
}

export function encryptSecret(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, key(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${VERSION}:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(payload: string): string {
  const [version, ivHex, tagHex, cipherHex] = payload.split(":");
  if (version !== VERSION || !ivHex || !tagHex || !cipherHex) {
    throw new Error("Invalid encrypted secret format.");
  }
  const decipher = createDecipheriv(ALGORITHM, key(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([
    decipher.update(Buffer.from(cipherHex, "hex")),
    decipher.final(),
  ]).toString("utf8");
}

/**
 * Encrypts any application value that must be readable later (for example a
 * one-time child PIN shown to its parent). Same key material as MFA secrets but
 * a distinct salt, so the two uses do not share ciphertext domains.
 */
export function encryptValue(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, keyFor(VALUE_SALT), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${VERSION}:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptValue(payload: string): string {
  const [version, ivHex, tagHex, cipherHex] = payload.split(":");
  if (version !== VERSION || !ivHex || !tagHex || !cipherHex) {
    throw new Error("Invalid encrypted value format.");
  }
  const decipher = createDecipheriv(ALGORITHM, keyFor(VALUE_SALT), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([
    decipher.update(Buffer.from(cipherHex, "hex")),
    decipher.final(),
  ]).toString("utf8");
}
