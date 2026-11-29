import { describe, expect, it } from "vitest";

import {
  certificateAwardRuleMatches,
  describeCertificateAwardRule,
  parseCertificateAwardRule,
  pickCertificateTemplate,
  withCertificateAwardRule,
} from "@/lib/certificates/eligibility";

const template = (code: string, criteria: unknown, displayOrder = 0) => ({ code, criteria, displayOrder });

describe("parseCertificateAwardRule", () => {
  it("reads the issue object", () => {
    expect(parseCertificateAwardRule({ issue: { event: "quiz", minScore: 75 } })).toEqual({
      event: "quiz",
      minScore: 75,
      requirePerfect: false,
    });
  });

  it("clamps and rounds the minimum score", () => {
    expect(parseCertificateAwardRule({ issue: { event: "quiz", minScore: 140.4 } })?.minScore).toBe(100);
    expect(parseCertificateAwardRule({ issue: { event: "quiz", minScore: -5 } })?.minScore).toBe(0);
  });

  it("keeps legacy quiz_mastery and perfect_score rules working", () => {
    expect(parseCertificateAwardRule({ type: "quiz_mastery", score: 90 })).toEqual({
      event: "quiz",
      minScore: 90,
      requirePerfect: false,
    });
    expect(parseCertificateAwardRule({ type: "perfect_score", score: 100 })?.requirePerfect).toBe(true);
    expect(parseCertificateAwardRule({ type: "quiz_mastery" })?.minScore).toBe(90);
  });

  it("ignores templates without an automatic rule", () => {
    expect(parseCertificateAwardRule({})).toBeNull();
    expect(parseCertificateAwardRule({ type: "learning_milestone", lessons: 10 })).toBeNull();
    expect(parseCertificateAwardRule({ type: "manual" })).toBeNull();
    expect(parseCertificateAwardRule({ issue: { event: "lesson_count", minScore: 5 } })).toBeNull();
    expect(parseCertificateAwardRule("not json")).toBeNull();
    expect(parseCertificateAwardRule(null)).toBeNull();
  });

  it("reads criteria stored as a JSON string", () => {
    expect(parseCertificateAwardRule('{"issue":{"event":"quiz","minScore":60}}')?.minScore).toBe(60);
  });
});

describe("certificateAwardRuleMatches", () => {
  it("matches a threshold score", () => {
    const rule = { event: "quiz" as const, minScore: 80, requirePerfect: false };
    expect(certificateAwardRuleMatches(rule, { kind: "quiz", score: 79 })).toBe(false);
    expect(certificateAwardRuleMatches(rule, { kind: "quiz", score: 80 })).toBe(true);
  });

  it("matches a perfect score only when requirePerfect is set", () => {
    const rule = { event: "quiz" as const, minScore: 100, requirePerfect: true };
    expect(certificateAwardRuleMatches(rule, { kind: "quiz", score: 99 })).toBe(false);
    expect(certificateAwardRuleMatches(rule, { kind: "quiz", score: 100 })).toBe(true);
  });

  it("rejects a non-numeric score", () => {
    const rule = { event: "quiz" as const, minScore: 0, requirePerfect: false };
    expect(certificateAwardRuleMatches(rule, { kind: "quiz", score: Number.NaN })).toBe(false);
  });
});

describe("pickCertificateTemplate", () => {
  const templates = [
    template("perfect_score", { type: "perfect_score", score: 100 }),
    template("quiz_mastery", { issue: { event: "quiz", minScore: 90 } }),
    template("effort_award", { issue: { event: "quiz", minScore: 60 }, }, 1),
    template("manual_only", {}),
    { code: "inactive_like", criteria: { type: "learning_milestone", lessons: 10 }, displayOrder: 2 },
  ];

  it("prefers the highest matching threshold", () => {
    expect(pickCertificateTemplate(templates, { kind: "quiz", score: 100 })?.code).toBe("perfect_score");
    expect(pickCertificateTemplate(templates, { kind: "quiz", score: 95 })?.code).toBe("quiz_mastery");
    expect(pickCertificateTemplate(templates, { kind: "quiz", score: 70 })?.code).toBe("effort_award");
  });

  it("returns null when nothing matches", () => {
    expect(pickCertificateTemplate(templates, { kind: "quiz", score: 10 })).toBeNull();
    expect(pickCertificateTemplate([], { kind: "quiz", score: 100 })).toBeNull();
  });

  it("breaks ties with display order", () => {
    const tied = [
      template("later", { issue: { event: "quiz", minScore: 70 } }, 5),
      template("earlier", { issue: { event: "quiz", minScore: 70 } }, 1),
    ];
    expect(pickCertificateTemplate(tied, { kind: "quiz", score: 70 })?.code).toBe("earlier");
  });

  it("accepts criteria stored as a JSON string", () => {
    const row = template("stringy", JSON.stringify({ issue: { event: "quiz", minScore: 50 } }));
    expect(pickCertificateTemplate([row], { kind: "quiz", score: 55 })?.code).toBe("stringy");
  });
});

describe("withCertificateAwardRule", () => {
  it("adds the rule and keeps the design and media", () => {
    const next = withCertificateAwardRule(
      { design: { theme: "royal" }, media: [{ id: "a" }] },
      { event: "quiz", minScore: 85, requirePerfect: false },
    );
    expect(next.issue).toEqual({ event: "quiz", minScore: 85 });
    expect(next.design).toEqual({ theme: "royal" });
    expect(next.media).toEqual([{ id: "a" }]);
  });

  it("replaces legacy rule keys so the rule is not read twice", () => {
    const next = withCertificateAwardRule(
      { type: "quiz_mastery", score: 90, design: {} },
      { event: "quiz", minScore: 70, requirePerfect: false },
    );
    expect(next.type).toBeUndefined();
    expect(next.score).toBeUndefined();
    expect(parseCertificateAwardRule(next)?.minScore).toBe(70);
  });

  it("clears the rule without losing the design", () => {
    const next = withCertificateAwardRule(
      { type: "perfect_score", score: 100, design: { theme: "aurora" } },
      null,
    );
    expect(parseCertificateAwardRule(next)).toBeNull();
    expect(next.issue).toBeUndefined();
    expect(next.design).toEqual({ theme: "aurora" });
  });

  it("accepts string criteria", () => {
    const next = withCertificateAwardRule('{"design":{"theme":"forest"}}', {
      event: "quiz",
      minScore: 60,
      requirePerfect: false,
    });
    expect(next.design).toEqual({ theme: "forest" });
    expect(parseCertificateAwardRule(next)?.minScore).toBe(60);
  });
});

describe("describeCertificateAwardRule", () => {
  it("describes each rule shape", () => {
    expect(describeCertificateAwardRule(null)).toContain("No automatic award");
    expect(
      describeCertificateAwardRule({ event: "quiz", minScore: 100, requirePerfect: true }),
    ).toContain("perfect 100%");
    expect(
      describeCertificateAwardRule({ event: "quiz", minScore: 75, requirePerfect: false }),
    ).toContain("75%");
  });
});
