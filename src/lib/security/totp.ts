import "server-only";

import { createHmac, randomBytes } from "node:crypto";

import { safeEqual } from "@/lib/security/password";

/**
 * RFC 6238 TOTP (SHA-1, 30-second step, six digits).
 *
 * Implemented locally so no authenticator secret or code is sent to a third
 * party. Codes are accepted with a one-step clock drift window.
 */
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP_MS = 30_000;

function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32Decode(input: string): Buffer {
  const normalized = input.toUpperCase().replace(/=+$/, "").replace(/\s+/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const character of normalized) {
    const index = BASE32_ALPHABET.indexOf(character);
    if (index < 0) {
      throw new Error("Invalid authenticator secret.");
    }
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function totpUri(secret: string, email: string, issuer = "MAKENNA LAB"): string {
  const label = encodeURIComponent(`${issuer}:${email}`);
  const params = new URLSearchParams({
    secret: secret.toUpperCase(),
    issuer,
    algorithm: "SHA1",
    digits: "6",
    period: "30",
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

function codeForCounter(secret: string, counter: number): string {
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", base32Decode(secret)).update(buffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    (digest[offset + 1] << 16) |
    (digest[offset + 2] << 8) |
    digest[offset + 3];
  return String(binary % 1_000_000).padStart(6, "0");
}

/** Returns the matching time-step counter so callers can reject replay. */
export function totpCounterForCode(secret: string, code: string, window = 1): number | null {
  if (!/^\d{6}$/.test(code)) {
    return null;
  }
  const counter = Math.floor(Date.now() / STEP_MS);
  for (let offset = -window; offset <= window; offset++) {
    if (safeEqual(codeForCounter(secret, counter + offset), code)) {
      return counter + offset;
    }
  }
  return null;
}

export function verifyTotpCode(secret: string, code: string, window = 1): boolean {
  return totpCounterForCode(secret, code, window) !== null;
}

export function generateRecoveryCodes(count = 8): string[] {
  return Array.from({ length: count }, () =>
    randomBytes(6).toString("base64url").replace(/[-_]/g, "").slice(0, 10).toUpperCase(),
  );
}
