/**
 * Certificate award rules.
 *
 * The rule lives inside the template's `criteria` JSON next to the design, so
 * developers can add as many templates as they like and the quiz engine picks
 * the best match for each learner instead of only issuing the two built-in
 * codes:
 *
 *   { "issue": { "event": "quiz", "minScore": 80 }, "design": { ... } }
 *
 * Older templates store the rule as `type` + `score`; both shapes are read.
 * A template without a readable rule is never issued automatically, so a new
 * template stays manual until its rule is set in the certificate designer.
 */

export type CertificateAwardRule = {
  event: "quiz";
  minScore: number;
  requirePerfect: boolean;
};

export type CertificateAwardEvent = {
  kind: "quiz";
  score: number;
};

const LEGACY_SCORE = 90;

function readCriteria(criteria: unknown): Record<string, unknown> {
  if (typeof criteria === "string") {
    try {
      const parsed: unknown = JSON.parse(criteria);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
    return {};
  }
  if (criteria && typeof criteria === "object" && !Array.isArray(criteria)) {
    return criteria as Record<string, unknown>;
  }
  return {};
}

function toScore(value: unknown): number | null {
  const score = typeof value === "string" ? Number(value) : value;
  if (typeof score !== "number" || !Number.isFinite(score)) return null;
  return Math.min(100, Math.max(0, Math.round(score)));
}

/** Reads the auto-award rule from a template's stored criteria. */
export function parseCertificateAwardRule(criteria: unknown): CertificateAwardRule | null {
  const source = readCriteria(criteria);

  const issue = source.issue;
  if (issue && typeof issue === "object" && !Array.isArray(issue)) {
    const record = issue as Record<string, unknown>;
    const event = record.event ?? record.on;
    if (event !== "quiz") return null;
    const minScore = toScore(record.minScore) ?? 0;
    return { event: "quiz", minScore, requirePerfect: minScore >= 100 };
  }

  const type = typeof source.type === "string" ? source.type : "";
  if (type === "perfect_score") return { event: "quiz", minScore: 100, requirePerfect: true };
  if (type === "quiz_mastery") {
    const minScore = toScore(source.score) ?? LEGACY_SCORE;
    return { event: "quiz", minScore, requirePerfect: minScore >= 100 };
  }
  return null;
}

/** Perfect-only rules need a full score; every other rule uses a threshold. */
export function certificateAwardRuleMatches(rule: CertificateAwardRule, event: CertificateAwardEvent): boolean {
  if (event.kind !== rule.event) return false;
  if (!Number.isFinite(event.score)) return false;
  if (rule.requirePerfect) return event.score >= 100;
  return event.score >= rule.minScore;
}

/**
 * Picks the most specific matching template: the highest threshold wins, then
 * display order, then code. Only templates the engine can evaluate take part.
 */
export function pickCertificateTemplate<
  T extends { code: string; displayOrder?: number | null; criteria: unknown },
>(templates: readonly T[], event: CertificateAwardEvent): T | null {
  const matches = templates
    .map((template) => ({ template, rule: parseCertificateAwardRule(template.criteria) }))
    .filter((entry): entry is { template: T; rule: CertificateAwardRule } => {
      return entry.rule !== null && certificateAwardRuleMatches(entry.rule, event);
    });

  matches.sort((a, b) => {
    if (a.rule.minScore !== b.rule.minScore) return b.rule.minScore - a.rule.minScore;
    const orderA = a.template.displayOrder ?? 0;
    const orderB = b.template.displayOrder ?? 0;
    if (orderA !== orderB) return orderA - orderB;
    return a.template.code.localeCompare(b.template.code);
  });

  return matches[0]?.template ?? null;
}

/** Writes the rule back into the criteria, replacing any legacy rule keys. */
export function withCertificateAwardRule(
  criteria: unknown,
  rule: CertificateAwardRule | null,
): Record<string, unknown> {
  const next = { ...readCriteria(criteria) };
  // `type`, `score` and `lessons` are the legacy rule fields; the issue object
  // supersedes them so clearing the rule really stops automatic issuing.
  delete next.type;
  delete next.score;
  delete next.lessons;
  if (!rule) {
    delete next.issue;
    return next;
  }
  next.issue = { event: rule.event, minScore: rule.minScore };
  return next;
}

/** Short human sentence for the developer designer. */
export function describeCertificateAwardRule(rule: CertificateAwardRule | null): string {
  if (!rule) return "No automatic award. Issue this certificate manually.";
  if (rule.requirePerfect) return "Awarded automatically for a perfect 100% quiz score.";
  return `Awarded automatically when a quiz score is ${rule.minScore}% or higher.`;
}
