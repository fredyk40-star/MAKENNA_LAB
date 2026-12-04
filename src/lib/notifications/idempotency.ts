/**
 * Pure helpers for idempotent published-content dispatch.
 *
 * MySQL/TiDB reports a duplicate primary key with error code `ER_DUP_ENTRY`
 * (errno 1062). Detecting it lets a retried publish short-circuit instead of
 * creating duplicate inbox rows or re-sending pushes.
 */

export function isDuplicateKeyError(error: unknown): boolean {
  const candidate = error as { code?: string; errno?: number; message?: string } | null;
  if (!candidate) return false;
  return (
    candidate.code === "ER_DUP_ENTRY" ||
    candidate.errno === 1062 ||
    (candidate.message ?? "").includes("Duplicate entry")
  );
}

/** Stable event key for a published resource, e.g. `lesson:publish:<id>`. */
export function publishEventKey(kind: string, id: string): string {
  const safeKind =
    kind
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 20) || "content";
  const safeId = id.trim().slice(0, 120);
  return `${safeKind}:publish:${safeId}`;
}
