const MAX_CODE_LENGTH = 60;

function normalise(pattern: string): string {
  const cleaned = pattern
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || "lesson";
}

function fitCode(value: string): string {
  if (value.length <= MAX_CODE_LENGTH) return value;
  const digits = value.match(/\d+$/)?.[0] ?? "";
  const prefix = value.slice(0, value.length - digits.length);
  return `${prefix.slice(0, MAX_CODE_LENGTH - digits.length)}${digits}`.slice(0, MAX_CODE_LENGTH);
}

/**
 * Suggests a fresh code from a previously used pattern.
 * `kg1-count-1-10` becomes `kg1-count-1-11`; `phonics-basics` becomes
 * `phonics-basics-2`. Existing codes are skipped so the suggestion cannot
 * violate the subject + code uniqueness constraint.
 */
export function nextCodeFromPattern(pattern: string, existingCodes: string[]): string {
  const used = new Set(existingCodes.map((code) => code.toLowerCase()));
  const source = normalise(pattern);
  const match = /^(.*?)(\d+)$/.exec(source);
  const prefix = match?.[1] ?? `${source}-`;
  const width = match?.[2].length ?? 1;
  let sequence = match ? Number(match[2]) + 1 : 2;

  const build = () => fitCode(`${prefix}${String(sequence).padStart(width, "0")}`);
  let candidate = build();
  while (used.has(candidate.toLowerCase())) {
    sequence += 1;
    candidate = build();
  }
  return candidate;
}
