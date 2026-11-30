import { describe, expect, it } from "vitest";

import { redactAuditDetails } from "@/lib/developer/audit-redaction";
import { assertLessonStateEditAllowed } from "@/lib/developer/lesson-state";

describe("lesson state guard", () => {
  const draft = { status: "draft", isPublished: 0 };

  it("allows metadata-only edits", () => {
    expect(() => assertLessonStateEditAllowed("lessons", { title: "Counting" }, draft)).not.toThrow();
  });

  it("allows the current state to be echoed back unchanged", () => {
    expect(() =>
      assertLessonStateEditAllowed("lessons", { status: "draft", isPublished: false }, draft),
    ).not.toThrow();
  });

  it("requires new lessons to be drafts", () => {
    expect(() => assertLessonStateEditAllowed("lessons", { status: "in_review" })).toThrow(
      /review workflow/,
    );
    expect(() => assertLessonStateEditAllowed("lessons", { isPublished: true })).toThrow(
      /review workflow/,
    );
  });

  it("rejects workflow changes through bulk CRUD", () => {
    expect(() =>
      assertLessonStateEditAllowed("lessons", { status: "published", isPublished: true }, draft),
    ).toThrow(/lesson workflow/);
    expect(() =>
      assertLessonStateEditAllowed("lessons", { status: "in_review" }, draft),
    ).toThrow(/lesson workflow/);
    expect(() => assertLessonStateEditAllowed("lessons", { isPublished: true }, draft)).toThrow(
      /lesson workflow/,
    );
  });

  it("does not affect other resources", () => {
    expect(() =>
      assertLessonStateEditAllowed(
        "quizzes",
        { status: "published", isPublished: true },
        { status: "draft", isPublished: 0 },
      ),
    ).not.toThrow();
  });
});

describe("audit detail redaction", () => {
  it("keeps ordinary field names that only contain 'pin'", () => {
    expect(redactAuditDetails({ mappingCount: 4, sectionCount: 1 })).toEqual({
      mappingCount: 4,
      sectionCount: 1,
    });
  });

  it("redacts real secret fields", () => {
    expect(
      redactAuditDetails({ pinHash: "x", parentPin: "1234", csrfToken: "abc", nested: { password: "y" } }),
    ).toEqual({
      pinHash: "[redacted]",
      parentPin: "[redacted]",
      csrfToken: "[redacted]",
      nested: { password: "[redacted]" },
    });
  });
});
