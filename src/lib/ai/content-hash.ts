import { createHash } from "node:crypto";

import { lessonOutputSchema, materialOutputSchema, quizOutputSchema } from "@/lib/validation/ai";

const CONTENT_SCHEMAS = {
  lesson: lessonOutputSchema,
  quiz: quizOutputSchema,
  material: materialOutputSchema,
} as const;

/**
 * Deterministic JSON serialisation for moderation fingerprints.
 *
 * TiDB/MySQL normalise `JSON` columns on write, which reorders object keys.
 * Hashing `JSON.stringify(value)` directly therefore produces a different
 * digest after a database round-trip and makes unchanged content look edited.
 * Sorting keys recursively keeps the digest stable regardless of storage order.
 */
function canonicalise(value: unknown): unknown {
  if (value === null) return null;
  if (Array.isArray(value)) {
    // JSON.stringify turns `undefined` array entries into `null`.
    return value.map((entry) => (entry === undefined ? null : canonicalise(entry)));
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    const source = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort()) {
      // JSON.stringify omits object properties whose value is `undefined`.
      if (source[key] === undefined) continue;
      result[key] = canonicalise(source[key]);
    }
    return result;
  }
  if (typeof value === "bigint") {
    throw new TypeError("Do not know how to serialize a BigInt");
  }
  return value;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalise(value));
}

/** Fingerprint of the exact content that was moderated and approved. */
export function generatedContentHash(content: unknown): string {
  return createHash("sha256").update(canonicalJson(content)).digest("hex");
}

/**
 * Rows generated before canonical hashing was introduced used
 * `JSON.stringify` on the Zod-parsed output, whose object keys follow the
 * generator schema order. Reparse the stored content with that schema to
 * reproduce the original serialisation; an unchanged legacy row then still
 * matches its stored fingerprint and does not need a fresh moderation call.
 */
function legacySchemaHash(contentType: string, content: unknown): string | null {
  const schema = CONTENT_SCHEMAS[contentType as keyof typeof CONTENT_SCHEMAS];
  if (!schema) return null;
  const parsed = schema.safeParse(content);
  if (!parsed.success) return null;
  return createHash("sha256").update(JSON.stringify(parsed.data)).digest("hex");
}

/**
 * True when `storedHash` still describes `content`, accepting both the current
 * canonical fingerprint and the legacy schema-order fingerprint.
 */
export function generatedContentHashMatches(
  contentType: string,
  content: unknown,
  storedHash: string | null,
): boolean {
  if (!storedHash) return false;
  if (storedHash === generatedContentHash(content)) return true;
  return storedHash === legacySchemaHash(contentType, content);
}
