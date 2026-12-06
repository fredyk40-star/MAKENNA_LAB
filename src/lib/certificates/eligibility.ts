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

export type CertificateAwardRule =
  | {
      event: "quiz";
      minScore: number;
      requirePerfect: boolean;
    }
  | {
      event: "lesson_count";
      minLessons: number;
    }
  | {
      event: "subject_completion";
    };

export type CertificateAwardEvent =
  | {
      kind: "quiz";
      score: number;
    }
  | {
      kind: "lesson_count";
      completedLessons: number;
    }
  | {
      kind: "subject_completion";
      subjectId: string;
      subjectName?: string;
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

function toCount(value: unknown): number | null {
  const count = typeof value === "string" ? Number(value) : value;
  if (typeof count !== "number" || !Number.isFinite(count)) return null;
  return Math.max(1, Math.round(count));
}

/** Reads the auto-award rule from a template's stored criteria. */
export function parseCertificateAwardRule(criteria: unknown): CertificateAwardRule | null {
  const source = readCriteria(criteria);

  const issue = source.issue;
  if (issue && typeof issue === "object" && !Array.isArray(issue)) {
    const record = issue as Record<string, unknown>;
    const event = record.event ?? record.on;
    if (event === "quiz") {
      const minScore = toScore(record.minScore) ?? 0;
      return { event: "quiz", minScore, requirePerfect: minScore >= 100 };
    }
    if (event === "lesson_count") {
      const minLessons = toCount(record.minLessons ?? record.count ?? record.lessons);
      if (minLessons) return { event: "lesson_count", minLessons };
      return null;
    }
    if (event === "subject_completion") {
      return { event: "subject_completion" };
    }
    return null;
  }

  const type = typeof source.type === "string" ? source.type : "";
  if (type === "perfect_score") return { event: "quiz", minScore: 100, requirePerfect: true };
  if (type === "quiz_mastery") {
    const minScore = toScore(source.score) ?? LEGACY_SCORE;
    return { event: "quiz", minScore, requirePerfect: minScore >= 100 };
  }
  if (type === "lesson_count" || type === "lessons_completed") {
    const minLessons = toCount(source.lessons ?? source.count ?? source.minLessons);
    if (minLessons) return { event: "lesson_count", minLessons };
  }
  if (type === "subject_completion" || type === "subject_complete") {
    return { event: "subject_completion" };
  }
  return null;
}

/** Whether an event satisfies a rule. */
export function certificateAwardRuleMatches(rule: CertificateAwardRule, event: CertificateAwardEvent): boolean {
  if (rule.event === "quiz") {
    if (event.kind !== "quiz" || !Number.isFinite(event.score)) return false;
    if (rule.requirePerfect) return event.score >= 100;
    return event.score >= rule.minScore;
  }
  if (rule.event === "lesson_count") {
    return event.kind === "lesson_count" && event.completedLessons >= rule.minLessons;
  }
  if (rule.event === "subject_completion") {
    return event.kind === "subject_completion";
  }
  return false;
}

function ruleSpecificity(rule: CertificateAwardRule): number {
  if (rule.event === "quiz") return rule.minScore;
  if (rule.event === "lesson_count") return rule.minLessons;
  return 1000;
}

/**
 * Picks the most specific matching template: highest threshold/specificity wins,
 * then display order, then code.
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
    const spec = ruleSpecificity(b.rule) - ruleSpecificity(a.rule);
    if (spec !== 0) return spec;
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
  // legacy rule fields; the issue object supersedes them.
  delete next.type;
  delete next.score;
  delete next.lessons;
  if (!rule) {
    delete next.issue;
    return next;
  }
  if (rule.event === "quiz") {
    next.issue = { event: rule.event, minScore: rule.minScore };
  } else if (rule.event === "lesson_count") {
    next.issue = { event: rule.event, minLessons: rule.minLessons };
  } else {
    next.issue = { event: rule.event };
  }
  return next;
}

/** Short human sentence for the developer designer / student UI. */
export function describeCertificateAwardRule(rule: CertificateAwardRule | null): string {
  if (!rule) return "No automatic award. This certificate is issued manually.";
  if (rule.event === "quiz") {
    if (rule.requirePerfect) return "Awarded automatically for a perfect 100% quiz score.";
    return `Awarded automatically when a quiz score is ${rule.minScore}% or higher.`;
  }
  if (rule.event === "lesson_count") {
    return `Awarded automatically when you complete ${rule.minLessons} lesson${rule.minLessons === 1 ? "" : "s"}.`;
  }
  return "Awarded automatically when you complete all lessons in a subject.";
}
