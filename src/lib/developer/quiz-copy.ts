const MAX_CODE_LENGTH = 60;

function sanitizeCode(value: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");
  return cleaned || "quiz";
}

/**
 * Produces a unique, still-valid quiz code for a duplicated assessment.
 * Codes are unique per curriculum subject, so callers pass every code already
 * used by that subject.
 */
export function nextCopyCode(base: string, taken: Iterable<string>): string {
  const sanitized = sanitizeCode(base);
  const used = new Set(Array.from(taken, (code) => code.toLowerCase()));

  for (let index = 1; ; index += 1) {
    const suffix = index === 1 ? "-copy" : `-copy-${index}`;
    const room = Math.max(1, MAX_CODE_LENGTH - suffix.length);
    const stem = sanitized.slice(0, room).replace(/-+$/, "") || "quiz";
    const candidate = `${stem}${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
}
