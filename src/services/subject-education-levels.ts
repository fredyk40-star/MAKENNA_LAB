import "server-only";

import { and, asc, count, eq } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import {
  curriculumSubjects,
  educationLevels,
  lessons,
  quizzes,
  subjectEducationLevels,
  subjects,
} from "@/lib/db/schema";

export type SubjectLevelProfileInput = {
  displayName?: string | null;
  description?: string | null;
  displayOrder?: number | null;
  iconName?: string | null;
  color?: string | null;
};

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

function cleanOrder(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.trunc(value))
    : null;
}

export async function listSubjectEducationLevels() {
  const [subjectRows, levels, mappings, lessonCounts, quizCounts] = await Promise.all([
    db
      .select({ id: subjects.id, code: subjects.code, name: subjects.name, isActive: subjects.isActive })
      .from(subjects)
      .orderBy(asc(subjects.displayOrder), asc(subjects.name)),
    db
      .select({ id: educationLevels.id, code: educationLevels.code, name: educationLevels.name, displayOrder: educationLevels.displayOrder })
      .from(educationLevels)
      .orderBy(asc(educationLevels.displayOrder)),
    db
      .select({
        subjectId: subjectEducationLevels.subjectId,
        educationLevelId: subjectEducationLevels.educationLevelId,
        isAvailable: subjectEducationLevels.isAvailable,
        displayName: subjectEducationLevels.displayName,
        description: subjectEducationLevels.description,
        displayOrder: subjectEducationLevels.displayOrder,
        iconName: subjectEducationLevels.iconName,
        color: subjectEducationLevels.color,
      })
      .from(subjectEducationLevels),
    db
      .select({ subjectId: lessons.subjectId, total: count() })
      .from(lessons)
      .where(and(eq(lessons.isPublished, true), eq(lessons.status, "published")))
      .groupBy(lessons.subjectId),
    db
      .select({ subjectId: curriculumSubjects.subjectId, total: count() })
      .from(quizzes)
      .innerJoin(curriculumSubjects, eq(curriculumSubjects.id, quizzes.curriculumSubjectId))
      .where(eq(quizzes.isPublished, true))
      .groupBy(curriculumSubjects.subjectId),
  ]);
  const lessonCountBySubject = new Map(lessonCounts.map((row) => [row.subjectId, Number(row.total)]));
  const quizCountBySubject = new Map(quizCounts.map((row) => [row.subjectId, Number(row.total)]));
  const mappingsBySubject = new Map<string, typeof mappings>();
  for (const mapping of mappings) {
    const subjectMappings = mappingsBySubject.get(mapping.subjectId) ?? [];
    subjectMappings.push(mapping);
    mappingsBySubject.set(mapping.subjectId, subjectMappings);
  }
  return {
    levels,
    // Only subjects with published content are configurable; imported taxonomy
    // rows with no lessons or quizzes would just create empty student cards.
    subjects: subjectRows.flatMap((subject) => {
      const lessonCount = lessonCountBySubject.get(subject.id) ?? 0;
      const quizCount = quizCountBySubject.get(subject.id) ?? 0;
      if (lessonCount + quizCount === 0) return [];
      const subjectMappings = mappingsBySubject.get(subject.id) ?? [];
      return [{
        ...subject,
        lessonCount,
        quizCount,
        configured: subjectMappings.length > 0,
        availableLevelIds: subjectMappings
          .filter((mapping) => mapping.isAvailable)
          .map((mapping) => mapping.educationLevelId),
        profiles: Object.fromEntries(
          subjectMappings.map((mapping) => [
            mapping.educationLevelId,
            {
              displayName: mapping.displayName,
              description: mapping.description,
              displayOrder: mapping.displayOrder,
              iconName: mapping.iconName,
              color: mapping.color,
            },
          ]          ),
        ),
      }];
    }),
  };
}

export async function updateSubjectEducationLevels(
  subjectId: string,
  educationLevelIds: string[],
  profiles: Record<string, SubjectLevelProfileInput> = {},
) {
  const [subject] = await db.select({ id: subjects.id }).from(subjects).where(eq(subjects.id, subjectId)).limit(1);
  if (!subject) throw new AuthError("not_found", "Subject not found.");

  const [levels, existingRows] = await Promise.all([
    db.select({ id: educationLevels.id }).from(educationLevels),
    db.select().from(subjectEducationLevels).where(eq(subjectEducationLevels.subjectId, subjectId)),
  ]);
  const levelIds = new Set(levels.map((level) => level.id));
  const selectedIds = [...new Set(educationLevelIds)];
  if (selectedIds.some((id) => !levelIds.has(id))) {
    throw new AuthError("invalid_input", "Select education levels that exist.");
  }
  if (Object.keys(profiles).some((id) => !levelIds.has(id))) {
    throw new AuthError("invalid_input", "Profiles can only be set for education levels that exist.");
  }

  const existingByLevel = new Map(existingRows.map((row) => [row.educationLevelId, row]));
  await db.transaction(async (tx) => {
    await tx.delete(subjectEducationLevels).where(eq(subjectEducationLevels.subjectId, subjectId));
    if (levels.length > 0) {
      await tx.insert(subjectEducationLevels).values(
        levels.map((level) => {
          const existing = existingByLevel.get(level.id);
          const input = profiles[level.id] ?? {};
          return {
            subjectId,
            educationLevelId: level.id,
            isAvailable: selectedIds.includes(level.id),
            displayName: input.displayName !== undefined
              ? cleanText(input.displayName, 120)
              : existing?.displayName ?? null,
            description: input.description !== undefined
              ? cleanText(input.description, 2000)
              : existing?.description ?? null,
            displayOrder: input.displayOrder !== undefined
              ? cleanOrder(input.displayOrder)
              : existing?.displayOrder ?? null,
            iconName: input.iconName !== undefined
              ? cleanText(input.iconName, 60)
              : existing?.iconName ?? null,
            color: input.color !== undefined
              ? cleanText(input.color, 30)
              : existing?.color ?? null,
          };
        }),
      );
    }
  });
  return { subjectId, educationLevelIds: selectedIds };
}
