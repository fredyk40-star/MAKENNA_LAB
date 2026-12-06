import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import { buildExpandedLessonsCatalog } from "@/lib/db/expanded-lessons";

const EXPECTED_SUBJECT_IDS = [
  "subject-mathematics",
  "subject-science-stem",
  "subject-language-literacy",
  "subject-creative-arts",
  "subject-music-rhythm",
  "subject-social-studies",
] as const;

describe("Expanded subject lessons catalog", () => {
  const catalog = buildExpandedLessonsCatalog();

  it("generates over 500 published lessons for each of the 6 MAKENNA LAB subjects", () => {
    const countsBySubject = new Map<string, number>();
    for (const entry of catalog) {
      countsBySubject.set(
        entry.lesson.subjectId,
        (countsBySubject.get(entry.lesson.subjectId) ?? 0) + 1,
      );
    }

    for (const subjectId of EXPECTED_SUBJECT_IDS) {
      expect(countsBySubject.get(subjectId) ?? 0).toBeGreaterThan(500);
    }
    expect(catalog.length).toBeGreaterThan(3000);
  });

  it("keeps lesson IDs, codes, sections, exercises, and curriculum maps unique and valid", { timeout: 20000 }, () => {
    const ids = new Set<string>();
    const exerciseIds = new Set<string>();
    const objectiveIds = new Set<string>();
    const mappingIds = new Set<string>();
    const subjectCodes = new Set<string>();

    for (const entry of catalog) {
      expect(entry.lesson.id.length).toBeLessThanOrEqual(36);
      expect(entry.lesson.code.length).toBeLessThanOrEqual(60);
      expect(entry.lesson.isPublished).toBe(true);
      expect(entry.lesson.status).toBe("published");
      expect(entry.lesson.minAge).toBeGreaterThanOrEqual(4);
      expect(entry.lesson.maxAge).toBeLessThanOrEqual(15);

      expect(ids.has(entry.lesson.id)).toBe(false);
      ids.add(entry.lesson.id);

      const scKey = `${entry.lesson.subjectId}:${entry.lesson.code}`;
      expect(subjectCodes.has(scKey)).toBe(false);
      subjectCodes.add(scKey);

      expect(entry.sections).toHaveLength(4);
      expect(entry.sections.map((section) => section.title)).toEqual([
        "Learn",
        "See an example",
        "Guided practice",
        "Quick check",
      ]);
      expect(entry.sections.map((section) => section.position)).toEqual([1, 2, 3, 4]);
      for (const section of entry.sections) {
        expect(section.lessonId).toBe(entry.lesson.id);
        expect(section.content.length).toBeGreaterThan(40);
      }

      expect(entry.exercise.prompt.length).toBeGreaterThan(5);
      expect(entry.exercise.expectedAnswer.length).toBeGreaterThan(0);
      expect(entry.exercise.lessonId).toBe(entry.lesson.id);
      expect(entry.exercise.sectionId).toBe(entry.sections[2].id);
      expect(entry.exercise.position).toBe(1);

      expect(entry.exercise2.prompt.length).toBeGreaterThan(5);
      expect(entry.exercise2.expectedAnswer.length).toBeGreaterThan(0);
      expect(entry.exercise2.lessonId).toBe(entry.lesson.id);
      expect(entry.exercise2.sectionId).toBe(entry.sections[3].id);
      expect(entry.exercise2.position).toBe(1);
      expect(entry.exercise2.prompt).not.toBe(entry.exercise.prompt);

      for (const exercise of [entry.exercise, entry.exercise2]) {
        expect(exerciseIds.has(exercise.id)).toBe(false);
        exerciseIds.add(exercise.id);
      }

      expect(entry.curriculumMap.lessonId).toBe(entry.lesson.id);

      expect(entry.objective.lessonId).toBe(entry.lesson.id);
      expect(entry.objective.description).toContain("I can");
      expect(entry.objective.description.length).toBeGreaterThan(40);
      expect(objectiveIds.has(entry.objective.id)).toBe(false);
      objectiveIds.add(entry.objective.id);

      expect(entry.fullMap.lessonId).toBe(entry.lesson.id);
      expect(entry.fullMap.curriculumId).toBe("curriculum-makenna-core");
      expect(entry.fullMap.curriculumSubjectId).toBe(entry.lesson.subjectId.replace("subject-", "curriculum-subject-"));
      expect(entry.fullMap.strandId).toMatch(/^strand-core-(math|sci|lang|art|music|social)-[1-4]$/);
      expect(mappingIds.has(entry.fullMap.id)).toBe(false);
      mappingIds.add(entry.fullMap.id);
    }
  });

  it("makes the four stages of a lesson sequence genuinely different", () => {
    // Catalog order is topic -> age band -> explore, guided, everyday, mastery.
    expect(catalog.length % 4).toBe(0);

    for (let index = 0; index < catalog.length; index += 4) {
      const sequence = catalog.slice(index, index + 4);
      expect(new Set(sequence.map((entry) => entry.lesson.title)).size).toBe(4);
      expect(new Set(sequence.map((entry) => entry.lesson.description)).size).toBe(4);
      expect(new Set(sequence.map((entry) => entry.sections[2].content)).size).toBe(4);
      expect(new Set(sequence.map((entry) => entry.sections[3].content)).size).toBe(4);
      expect(new Set(sequence.map((entry) => entry.objective.description)).size).toBe(4);
    }
  });
});
