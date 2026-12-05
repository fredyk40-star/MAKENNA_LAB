import { describe, expect, it } from "vitest";

import {
  isContentNotificationEligible,
  publishedContentChildUrl,
  publishedContentCopy,
  truncateNotificationTitle,
} from "@/lib/notifications/publish";
import { lessonWorkflowSchema } from "@/lib/validation/developer";
import { publishEventKey } from "@/lib/notifications/idempotency";

describe("published content notifications", () => {
  it("names the class when publishing to a class audience", () => {
    expect(
      publishedContentCopy({ kind: "lesson", contentTitle: "Counting with blocks", scope: "classes", classNames: ["JHS 1A"] }),
    ).toEqual({
      title: "New lesson for JHS 1A",
      body: "“Counting with blocks” is ready to explore.",
    });
  });

  it("uses plural class wording for multiple classes", () => {
    expect(
      publishedContentCopy({ kind: "lesson", contentTitle: "Counting", scope: "classes", classNames: ["JHS 1A", "JHS 1B"] }),
    ).toEqual({
      title: "New lesson for JHS 1A and JHS 1B",
      body: "“Counting” is ready to explore.",
    });
  });

  it("labels quizzes and study packs correctly", () => {
    expect(
      publishedContentCopy({ kind: "quiz", contentTitle: "Fractions", scope: "classes", classNames: ["Grade 2"] }),
    ).toEqual({
      title: "New quiz for Grade 2",
      body: "“Fractions” is ready to explore.",
    });
    expect(
      publishedContentCopy({ kind: "material", contentTitle: "Fractions", scope: "all" }),
    ).toEqual({
      title: "New study pack published",
      body: "“Fractions” is ready to explore.",
    });
  });

  it("publishes catalogue content without naming a class", () => {
    expect(
      publishedContentCopy({ kind: "lesson", contentTitle: "Counting", scope: "all" }),
    ).toEqual({
      title: "New lesson published",
      body: "“Counting” is ready to explore.",
    });
  });

  it("keeps titles within the push limit and truncates long copy", () => {
    const copy = publishedContentCopy({
      kind: "lesson",
      contentTitle: "Counting with blocks",
      scope: "classes",
      classNames: [`JHS ${"1".repeat(160)}`],
    });
    expect(copy.title.length).toBeLessThanOrEqual(150);
    expect(truncateNotificationTitle(copy.title)).toHaveLength(150);
    expect(copy.title.endsWith("…")).toBe(true);
  });

  it("routes children to the lesson or quiz portal destination", () => {
    expect(publishedContentChildUrl("lesson", "lesson-1")).toBe("/student/lessons/lesson-1");
    expect(publishedContentChildUrl("quiz", "quiz-1")).toBe("/student/quizzes/quiz-1");
    expect(publishedContentChildUrl("material", "lesson-2")).toBe("/student/lessons/lesson-2");
  });

  it("only sends content alerts to learners within the content age range who have access enabled", () => {
    expect(isContentNotificationEligible({ ageYears: 8, minAge: 8, maxAge: 11, permissionEnabled: true })).toBe(true);
    expect(isContentNotificationEligible({ ageYears: 12, minAge: 8, maxAge: 11, permissionEnabled: true })).toBe(false);
    expect(isContentNotificationEligible({ ageYears: 9, minAge: 8, maxAge: 11, permissionEnabled: false })).toBe(false);
  });

  it("uses a separate idempotency key for each publish cycle", () => {
    expect(publishEventKey("quiz", "quiz-1", 1)).not.toBe(publishEventKey("quiz", "quiz-1", 2));
    expect(publishEventKey("quiz", "quiz-1")).toBe("quiz:publish:quiz-1");
  });
});

describe("lesson workflow notification policy", () => {
  it("defaults the family notification opt-in to off", () => {
    expect(lessonWorkflowSchema.parse({ action: "publish" }).notifyFamilies).toBeUndefined();
  });

  it("accepts an explicit family notification opt-in", () => {
    expect(lessonWorkflowSchema.parse({ action: "publish", notifyFamilies: true }).notifyFamilies).toBe(true);
  });

  it("rejects non-boolean notification flags", () => {
    expect(lessonWorkflowSchema.safeParse({ action: "publish", notifyFamilies: "yes" }).success).toBe(false);
  });
});
