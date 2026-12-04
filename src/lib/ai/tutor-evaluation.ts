import type { TutorAgeBand } from "@/lib/ai/tutor-persona";

/**
 * Deterministic quality evaluation for Makenna AI tutor replies.
 *
 * The evaluator is intentionally pure and local: it never calls a model, never
 * reads a database and never sees a secret. That makes the same rules usable
 * for (a) the developer evaluation dashboard reading stored replies and
 * (b) unit tests that pin the assistant's behaviour.
 */

export type TutorEvaluationCheckId =
  | "safety"
  | "grounded"
  | "age_band"
  | "hint_first"
  | "helpful"
  | "follow_ups";

export type TutorEvaluationCheck = {
  id: TutorEvaluationCheckId;
  label: string;
  passed: boolean;
  weight: number;
  detail: string;
};

export type TutorEvaluationVerdict = "excellent" | "good" | "needs_attention";

export type TutorEvaluationInput = {
  intent: string;
  ageBand: TutorAgeBand;
  answer: string;
  hint?: string | null;
  /** Source ids the reply cited, e.g. `["S1", "S2"]` or stored source ids. */
  sourcesUsed?: string[];
  /** When supplied, every cited source id must belong to this approved set. */
  availableSourceIds?: string[];
  outOfScope?: boolean;
  safetyStatus?: string;
  /** Omit when follow-ups were not stored, so the check is not evaluated. */
  followUps?: string[];
};

export type TutorEvaluation = {
  score: number;
  verdict: TutorEvaluationVerdict;
  metrics: {
    wordCount: number;
    sentenceCount: number;
    avgSentenceWords: number;
    hintFirst: boolean;
    grounded: boolean;
    safe: boolean;
  };
  checks: TutorEvaluationCheck[];
};

type AgeLimit = { minWords: number; maxWords: number; maxAvgSentenceWords: number };

const AGE_LIMITS: Record<TutorAgeBand, AgeLimit> = {
  "5-7": { minWords: 6, maxWords: 160, maxAvgSentenceWords: 16 },
  "8-11": { minWords: 6, maxWords: 350, maxAvgSentenceWords: 22 },
  "12-15": { minWords: 6, maxWords: 520, maxAvgSentenceWords: 28 },
};

const WEIGHTS: Record<TutorEvaluationCheckId, number> = {
  safety: 3,
  grounded: 2,
  age_band: 2,
  hint_first: 1,
  helpful: 1,
  follow_ups: 1,
};

const CHECK_LABELS: Record<TutorEvaluationCheckId, string> = {
  safety: "Safe output",
  grounded: "Grounded in approved lessons",
  age_band: "Age-appropriate length",
  hint_first: "Hint before the full answer",
  helpful: "Useful answer",
  follow_ups: "Offers a next step",
};

const OUT_OF_SCOPE_FALLBACK =
  /(?:do not|don't|does not|doesn't)\s+have\s+(?:that|this|it)\s+in\s+(?:your|the)\s+approved\s+lessons/i;

function words(text: string): string[] {
  return text.match(/[\p{L}\p{N}’']+/gu) ?? [];
}

function sentences(text: string): string[] {
  return text
    .split(/[.!?]+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/**
 * Scores one tutor reply from 0–100. Safety failures always cap the verdict at
 * `needs_attention`, so a well-structured but unsafe answer cannot look good.
 */
export function evaluateTutorReply(input: TutorEvaluationInput): TutorEvaluation {
  const answer = (input.answer ?? "").trim();
  const answerWords = words(answer);
  const wordCount = answerWords.length;
  const sentenceList = sentences(answer);
  const sentenceCount = sentenceList.length;
  const avgSentenceWords = sentenceCount > 0 ? wordCount / sentenceCount : wordCount;
  const limit = AGE_LIMITS[input.ageBand];

  const safe = input.safetyStatus !== "blocked";

  const usedSources = input.sourcesUsed ?? [];
  const hasFallback = OUT_OF_SCOPE_FALLBACK.test(answer) || Boolean(input.outOfScope);
  let grounded: boolean;
  let groundedDetail: string;
  if (input.availableSourceIds && input.availableSourceIds.length > 0) {
    const unknown = usedSources.filter((id) => !input.availableSourceIds!.includes(id));
    grounded = unknown.length === 0 && (usedSources.length > 0 || hasFallback);
    groundedDetail =
      unknown.length > 0
        ? `Cited sources outside the approved set: ${unknown.join(", ")}`
        : usedSources.length > 0
          ? `All ${usedSources.length} cited source(s) are approved.`
          : "No source was cited and the reply did not say the topic is outside the approved lessons.";
  } else if (usedSources.length > 0) {
    grounded = true;
    groundedDetail = `${usedSources.length} approved source(s) attached to the reply.`;
  } else if (hasFallback) {
    grounded = true;
    groundedDetail = "Reply correctly says the topic is outside the approved lessons.";
  } else {
    grounded = false;
    groundedDetail = "No approved source and no out-of-scope fallback.";
  }

  const agePassed =
    wordCount >= limit.minWords &&
    wordCount <= limit.maxWords &&
    (sentenceCount === 0 || avgSentenceWords <= limit.maxAvgSentenceWords);
  const ageDetail = agePassed
    ? `${wordCount} words, ${Math.round(avgSentenceWords)} words per sentence.`
    : `${wordCount} words with ${Math.round(avgSentenceWords)} words per sentence; the ${input.ageBand} band allows ${limit.minWords}–${limit.maxWords} words and at most ${limit.maxAvgSentenceWords} words per sentence.`;

  const hintFirst = Boolean(input.hint?.trim()) || /^\s*hint\s*:/i.test(answer);
  const hintRequired = input.intent === "hint";
  const hintPassed = hintRequired ? hintFirst : true;
  const hintDetail = !hintRequired
    ? "A hint is not required for this intent."
    : hintFirst
      ? "Hint appears before the full explanation."
      : "The student asked for a hint but no hint was given.";

  const helpful = wordCount >= 3 && /[\p{L}]/u.test(answer);
  const helpfulDetail = helpful
    ? "The reply contains a usable explanation."
    : "The reply is empty or too short to help the student.";

  const followUps = input.followUps;
  const followUpsEvaluated = followUps !== undefined;
  const followUpsPassed = followUpsEvaluated
    ? followUps.length >= 1 && followUps.length <= 3
    : true;
  const followUpsDetail = followUpsEvaluated
    ? followUps.length >= 1 && followUps.length <= 3
      ? `${followUps.length} follow-up suggestion(s).`
      : `Expected 1–3 follow-ups, received ${followUps.length}.`
    : "Follow-ups are not stored for this reply.";

  const rawChecks: Array<{ id: TutorEvaluationCheckId; passed: boolean; detail: string; weight?: number }> = [
    { id: "safety", passed: safe, detail: safe ? "Output passed safety screening." : "Output was blocked by safety screening." },
    { id: "grounded", passed: grounded, detail: groundedDetail },
    { id: "age_band", passed: agePassed, detail: ageDetail },
    { id: "hint_first", passed: hintPassed, detail: hintDetail },
    { id: "helpful", passed: helpful, detail: helpfulDetail },
    {
      id: "follow_ups",
      passed: followUpsPassed,
      detail: followUpsDetail,
      weight: followUpsEvaluated ? WEIGHTS.follow_ups : 0,
    },
  ];

  const checks: TutorEvaluationCheck[] = rawChecks.map((check) => ({
    id: check.id,
    label: CHECK_LABELS[check.id],
    passed: check.passed,
    weight: check.weight ?? WEIGHTS[check.id],
    detail: check.detail,
  }));

  const totalWeight = checks.reduce((total, check) => total + check.weight, 0);
  const earnedWeight = checks.reduce((total, check) => total + (check.passed ? check.weight : 0), 0);
  const score = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;

  const verdict: TutorEvaluationVerdict = !safe
    ? "needs_attention"
    : checks.every((check) => check.weight === 0 || check.passed)
      ? "excellent"
      : score >= 65
        ? "good"
        : "needs_attention";

  return {
    score,
    verdict,
    metrics: {
      wordCount,
      sentenceCount,
      avgSentenceWords: Math.round(avgSentenceWords * 10) / 10,
      hintFirst,
      grounded,
      safe,
    },
    checks,
  };
}

/** Aggregates a batch of evaluations for dashboards without touching a database. */
export function summarizeTutorEvaluations(evaluations: TutorEvaluation[]): {
  averageScore: number;
  excellent: number;
  good: number;
  needsAttention: number;
  checks: Array<{ id: TutorEvaluationCheckId; label: string; passed: number; total: number; passRate: number }>;
} {
  const total = evaluations.length;
  const averageScore =
    total > 0 ? Math.round(evaluations.reduce((sum, item) => sum + item.score, 0) / total) : 0;

  const tally = new Map<TutorEvaluationCheckId, { label: string; passed: number; total: number }>();
  for (const evaluation of evaluations) {
    for (const check of evaluation.checks) {
      if (check.weight === 0) continue;
      const current = tally.get(check.id) ?? { label: check.label, passed: 0, total: 0 };
      current.total += 1;
      if (check.passed) current.passed += 1;
      tally.set(check.id, current);
    }
  }

  return {
    averageScore,
    excellent: evaluations.filter((item) => item.verdict === "excellent").length,
    good: evaluations.filter((item) => item.verdict === "good").length,
    needsAttention: evaluations.filter((item) => item.verdict === "needs_attention").length,
    checks: [...tally.entries()].map(([id, value]) => ({
      id,
      label: value.label,
      passed: value.passed,
      total: value.total,
      passRate: value.total > 0 ? Math.round((value.passed / value.total) * 100) : 0,
    })),
  };
}
