import { describe, expect, it } from "vitest";

import { resourceConfigs } from "@/lib/developer/ui-config";
import {
  contentStandardSchema,
  curriculumIndicatorSchema,
  quizSchema,
} from "@/lib/validation/developer-resources";
import { lessonCurriculumUpdateSchema } from "@/lib/validation/curriculum";
import { quizTaxonomyUpdateSchema } from "@/lib/validation/assessment";

describe("developer taxonomy editing", () => {
  it("shows subject and grade context for curriculum standards and indicators", () => {
    const standard = resourceConfigs.contentStandards;
    expect(standard.columns).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: "subjectName", label: "Subject" }),
      expect.objectContaining({ key: "gradeLabel", label: "Grade" }),
    ]));

    const indicator = resourceConfigs.curriculumIndicators;
    expect(indicator.columns).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: "subjectName", label: "Subject" }),
      expect.objectContaining({ key: "gradeLabel", label: "Grade" }),
      expect.objectContaining({ key: "standardCode", label: "Standard" }),
    ]));
    expect(indicator.fields.find((field) => field.name === "contentStandardId")).toMatchObject({
      optionsEndpoint: "/api/developer/contentStandards",
      optionsLabelKey: "name",
    });
  });

  it("uses linked subject options and exposes dedicated mapping editors", () => {
    const lesson = resourceConfigs.lessons;
    const lessonSubject = lesson.fields.find((field) => field.name === "subjectId");
    expect(lessonSubject).toMatchObject({
      type: "select",
      optionsEndpoint: "/api/developer/subjects",
    });
    expect(lesson.additionalRowLink?.hrefTemplate).toBe("/developer/lessons/{id}/curriculum");

    const quiz = resourceConfigs.quizzes;
    const quizSubject = quiz.fields.find((field) => field.name === "curriculumSubjectId");
    expect(quizSubject).toMatchObject({
      type: "select",
      optionsEndpoint: "/api/developer/curriculum-subject-options",
    });
    expect(quiz.fields.some((field) => field.name === "topic")).toBe(false);
    expect(quiz.allowCreate).toBe(false);
    expect(quiz.rowLink?.hrefTemplate).toBe("/developer/quizzes/{id}/questions");
    expect(quiz.additionalRowLink?.hrefTemplate).toBe("/developer/quizzes/{id}/curriculum");
  });

  it("accepts lesson taxonomy mappings and permits clearing all mappings", () => {
    expect(lessonCurriculumUpdateSchema.safeParse({
      objectives: [{ description: "Compare quantities" }],
      mappings: [{ curriculumSubjectId: "curriculum-subject-id" }],
    }).success).toBe(true);
    expect(lessonCurriculumUpdateSchema.safeParse({ objectives: [], mappings: [] }).success).toBe(true);
    expect(lessonCurriculumUpdateSchema.safeParse({
      objectives: [],
      mappings: [{ strandId: "strand-id" }],
    }).success).toBe(false);
  });

  it("keeps legacy quizzes valid while requiring taxonomy topic ID and type together", () => {
    const legacyQuiz = { curriculumSubjectId: "subject-id", code: "legacy-quiz", title: "Legacy quiz" };
    expect(quizSchema.safeParse(legacyQuiz).success).toBe(true);
    expect(quizSchema.safeParse({
      ...legacyQuiz,
      curriculumTopicId: "strand-id",
      curriculumTopicType: "strand",
    }).success).toBe(true);
    expect(quizSchema.safeParse({ ...legacyQuiz, curriculumTopicId: "strand-id" }).success).toBe(false);
    expect(quizSchema.safeParse({ ...legacyQuiz, curriculumTopicType: "strand" }).success).toBe(false);
  });

  it("requires a curriculum topic selection for taxonomy editor updates", () => {
    const selection = {
      curriculumSubjectId: "curriculum-subject-id",
      curriculumTopicId: "strand-id",
      curriculumTopicType: "strand",
    };
    expect(quizTaxonomyUpdateSchema.safeParse(selection).success).toBe(true);
    expect(quizTaxonomyUpdateSchema.safeParse({ ...selection, curriculumTopicType: "invalid" }).success).toBe(false);
  });

  it("accepts official curriculum reference codes for standards and indicators", () => {
    expect(contentStandardSchema.safeParse({
      subStrandId: "sub-strand-id",
      indicatorCode: "B1.1.1.1",
      description: "Demonstrate understanding.",
    }).success).toBe(true);
    expect(curriculumIndicatorSchema.safeParse({
      contentStandardId: "content-standard-id",
      code: "B1.1.1.1.1",
      description: "Identify and describe.",
    }).success).toBe(true);
  });
});
