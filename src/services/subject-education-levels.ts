import "server-only";

import { asc, eq } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import { educationLevels, subjectEducationLevels, subjects } from "@/lib/db/schema";

export async function listSubjectEducationLevels() {
  const [subjectRows, levels, mappings] = await Promise.all([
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
      })
      .from(subjectEducationLevels),
  ]);
  const mappingsBySubject = new Map<string, typeof mappings>();
  for (const mapping of mappings) {
    const subjectMappings = mappingsBySubject.get(mapping.subjectId) ?? [];
    subjectMappings.push(mapping);
    mappingsBySubject.set(mapping.subjectId, subjectMappings);
  }
  return {
    levels,
    subjects: subjectRows.map((subject) => {
      const subjectMappings = mappingsBySubject.get(subject.id) ?? [];
      return {
        ...subject,
        configured: subjectMappings.length > 0,
        availableLevelIds: subjectMappings
          .filter((mapping) => mapping.isAvailable)
          .map((mapping) => mapping.educationLevelId),
      };
    }),
  };
}

export async function updateSubjectEducationLevels(subjectId: string, educationLevelIds: string[]) {
  const [subject] = await db.select({ id: subjects.id }).from(subjects).where(eq(subjects.id, subjectId)).limit(1);
  if (!subject) throw new AuthError("not_found", "Subject not found.");

  const levels = await db.select({ id: educationLevels.id }).from(educationLevels);
  const levelIds = new Set(levels.map((level) => level.id));
  const selectedIds = [...new Set(educationLevelIds)];
  if (selectedIds.some((id) => !levelIds.has(id))) {
    throw new AuthError("invalid_input", "Select education levels that exist.");
  }

  await db.transaction(async (tx) => {
    await tx.delete(subjectEducationLevels).where(eq(subjectEducationLevels.subjectId, subjectId));
    if (levels.length > 0) {
      await tx.insert(subjectEducationLevels).values(
        levels.map((level) => ({
          subjectId,
          educationLevelId: level.id,
          isAvailable: selectedIds.includes(level.id),
        })),
      );
    }
  });
  return { subjectId, educationLevelIds: selectedIds };
}
