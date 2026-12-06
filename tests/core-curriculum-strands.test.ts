import { describe, expect, it } from "vitest";

import {
  buildCoreCurriculumStrandRows,
  CORE_CURRICULUM_STRAND_SOURCE,
} from "@/lib/db/core-curriculum-strands";

describe("MAKENNA LAB core curriculum strands", () => {
  const rows = buildCoreCurriculumStrandRows();

  it("provides strand records for each of the six core curriculum subjects", () => {
    const expectedSubjects = [
      "mathematics",
      "science-stem",
      "language-literacy",
      "creative-arts",
      "music-rhythm",
      "social-studies",
    ];
    const subjectIds = new Set(rows.map((row) => row.curriculumSubjectId));

    expect(rows).toHaveLength(24);
    expect([...subjectIds].sort()).toEqual(
      expectedSubjects.map((code) => `curriculum-subject-${code}`).sort(),
    );
    for (const curriculumSubjectId of subjectIds) {
      expect(rows.filter((row) => row.curriculumSubjectId === curriculumSubjectId)).toHaveLength(4);
    }
  });

  it("labels the taxonomy non-official and uses stable, unique storage keys", () => {
    expect(CORE_CURRICULUM_STRAND_SOURCE).toMatch(/internal/i);
    expect(CORE_CURRICULUM_STRAND_SOURCE).toMatch(/not an official NaCCA\/GES strand/i);
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
    expect(new Set(rows.map((row) => `${row.curriculumSubjectId}:${row.code}`)).size).toBe(rows.length);
    expect(rows.every((row) => row.id.length <= 36)).toBe(true);
    expect(rows.every((row) => row.sourceReference === CORE_CURRICULUM_STRAND_SOURCE)).toBe(true);
    expect(rows.every((row) => row.sourceUrl === null)).toBe(true);
  });

  it("keeps the approved core subject names", () => {
    expect(rows.find((row) => row.curriculumSubjectId === "curriculum-subject-mathematics")?.name)
      .toBe("Numbers and Operations");
    expect(rows.find((row) => row.curriculumSubjectId === "curriculum-subject-music-rhythm")?.name)
      .toBe("Rhythm and Beat");
  });
});
