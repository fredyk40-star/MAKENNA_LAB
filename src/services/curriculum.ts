import "server-only";

import { and, asc, eq, inArray, sql } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import {
  classes,
  contentStandards,
  curricula,
  curriculumImports,
  curriculumIndicators,
  curriculumSubjects,
  educationLevels,
  learningObjectives,
  lessonClasses,
  lessonCurriculumMappings,
  lessonExercises,
  lessonObjectives,
  lessonResources,
  lessonSections,
  lessons,
  strands,
  subjects,
  subStrands,
} from "@/lib/db/schema";
import { recordAdminAudit } from "@/lib/developer/audit";
import type { DeveloperContext } from "@/lib/developer/dto";
import {
  curriculumImportRowSchema,
  curriculumImportSchema,
  lessonCurriculumUpdateSchema,
  lessonCreateSchema,
  type CurriculumImportRow,
  type LessonCurriculumUpdateInput,
  type LessonCreateInput,
} from "@/lib/validation/curriculum";

/** Phase 8 curriculum hierarchy, controlled import and lesson-building services. */

function clean(value: string | undefined | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function requireContentAdmin(context: DeveloperContext): void {
  if (!context.user.roles.includes("super_admin")) {
    throw new AuthError("unauthorized", "Only verified super administrators may manage curriculum content.");
  }
}

function notFound(entity: string): never {
  throw new AuthError("not_found", `${entity} not found.`);
}

function invalid(message: string): never {
  throw new AuthError("invalid_input", message);
}

export async function setSubjectActive(
  id: string,
  isActive: boolean,
  context: DeveloperContext,
): Promise<{ id: string; isActive: boolean }> {
  requireContentAdmin(context);
  const [subject] = await db
    .select({ id: subjects.id, name: subjects.name, isActive: subjects.isActive })
    .from(subjects)
    .where(eq(subjects.id, id))
    .limit(1);
  if (!subject) notFound("Subject");

  await db.update(subjects).set({ isActive }).where(eq(subjects.id, id));
  await recordAdminAudit(context, "developer.subject.status", "subject", id, {
    name: subject.name,
    previousIsActive: subject.isActive,
    isActive,
  });
  return { id, isActive };
}

type MappingValues = {
  curriculumId: string;
  curriculumSubjectId: string;
  strandId: string | null;
  subStrandId: string | null;
  contentStandardId: string | null;
  curriculumIndicatorId: string | null;
  learningObjectiveId: string | null;
  sourceReference: string | null;
};

async function resolveMapping(
  mapping: LessonCreateInput["mappings"][number],
  expectedSubjectId: string,
): Promise<MappingValues> {
  const [curriculumSubject] = await db
    .select({
      id: curriculumSubjects.id,
      curriculumId: curriculumSubjects.curriculumId,
      subjectId: curriculumSubjects.subjectId,
    })
    .from(curriculumSubjects)
    .where(eq(curriculumSubjects.id, mapping.curriculumSubjectId))
    .limit(1);
  if (!curriculumSubject || curriculumSubject.subjectId !== expectedSubjectId) {
    invalid("Every curriculum mapping must belong to the lesson subject.");
  }

  const learningObjectiveId = clean(mapping.learningObjectiveId);
  let curriculumIndicatorId = clean(mapping.curriculumIndicatorId);
  let contentStandardId = clean(mapping.contentStandardId);
  let subStrandId = clean(mapping.subStrandId);
  let strandId = clean(mapping.strandId);

  if (learningObjectiveId) {
    const [objective] = await db
      .select({ id: learningObjectives.id, curriculumIndicatorId: learningObjectives.curriculumIndicatorId })
      .from(learningObjectives)
      .where(eq(learningObjectives.id, learningObjectiveId))
      .limit(1);
    if (!objective) invalid("A mapped learning objective does not exist.");
    if (!curriculumIndicatorId) curriculumIndicatorId = objective.curriculumIndicatorId;
    if (curriculumIndicatorId !== objective.curriculumIndicatorId) {
      invalid("The mapped indicator does not match the learning objective.");
    }
  }

  if (curriculumIndicatorId) {
    const [indicator] = await db
      .select({ id: curriculumIndicators.id, contentStandardId: curriculumIndicators.contentStandardId })
      .from(curriculumIndicators)
      .where(eq(curriculumIndicators.id, curriculumIndicatorId))
      .limit(1);
    if (!indicator) invalid("A mapped curriculum indicator does not exist.");
    if (!contentStandardId) contentStandardId = indicator.contentStandardId;
    if (contentStandardId !== indicator.contentStandardId) {
      invalid("The mapped content standard does not match the indicator.");
    }
  }

  if (contentStandardId) {
    const [standard] = await db
      .select({ id: contentStandards.id, subStrandId: contentStandards.subStrandId })
      .from(contentStandards)
      .where(eq(contentStandards.id, contentStandardId))
      .limit(1);
    if (!standard) invalid("A mapped content standard does not exist.");
    if (!subStrandId) subStrandId = standard.subStrandId;
    if (subStrandId !== standard.subStrandId) {
      invalid("The mapped sub-strand does not match the content standard.");
    }
  }

  if (subStrandId) {
    const [subStrand] = await db
      .select({ id: subStrands.id, strandId: subStrands.strandId })
      .from(subStrands)
      .where(eq(subStrands.id, subStrandId))
      .limit(1);
    if (!subStrand) invalid("A mapped sub-strand does not exist.");
    if (!strandId) strandId = subStrand.strandId;
    if (strandId !== subStrand.strandId) {
      invalid("The mapped strand does not match the sub-strand.");
    }
  }

  if (strandId) {
    const [strand] = await db
      .select({ id: strands.id, curriculumSubjectId: strands.curriculumSubjectId })
      .from(strands)
      .where(eq(strands.id, strandId))
      .limit(1);
    if (!strand || strand.curriculumSubjectId !== mapping.curriculumSubjectId) {
      invalid("The mapped strand does not belong to the curriculum subject.");
    }
  }

  return {
    curriculumId: curriculumSubject.curriculumId,
    curriculumSubjectId: mapping.curriculumSubjectId,
    strandId,
    subStrandId,
    contentStandardId,
    curriculumIndicatorId,
    learningObjectiveId,
    sourceReference: clean(mapping.sourceReference),
  };
}

export async function createLesson(
  rawInput: unknown,
  context: DeveloperContext,
): Promise<Record<string, unknown>> {
  requireContentAdmin(context);
  const parsed = lessonCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AuthError("invalid_input", "Check the lesson fields and try again.");
  }
  const input = parsed.data;

  const [subject] = await db
    .select({ id: subjects.id, curriculumId: subjects.curriculumId })
    .from(subjects)
    .where(eq(subjects.id, input.subjectId))
    .limit(1);
  if (!subject) invalid("Select a valid subject.");

  if (input.classIds.length) {
    const found = await db
      .select({ id: classes.id })
      .from(classes)
      .where(inArray(classes.id, input.classIds));
    if (found.length !== new Set(input.classIds).size) {
      invalid("One or more selected school classes do not exist.");
    }
  }

  const [duplicate] = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(and(eq(lessons.subjectId, input.subjectId), eq(lessons.code, input.code)))
    .limit(1);
  if (duplicate) invalid("A lesson with that code already exists for this subject.");

  if (input.minAge > input.maxAge) {
    invalid("The minimum age cannot be greater than the maximum age.");
  }

  const mappings = await Promise.all(
    input.mappings.map((mapping) => resolveMapping(mapping, input.subjectId)),
  );

  const lessonId = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(lessons)
      .values({
        subjectId: input.subjectId,
        code: input.code,
        title: input.title,
        description: clean(input.description),
        difficulty: input.difficulty,
        estimatedMinutes: input.estimatedMinutes,
        minAge: input.minAge,
        maxAge: input.maxAge,
        xpReward: input.xpReward,
        sortOrder: input.sortOrder,
        status: "draft",
        isPublished: false,
      })
      .$returningId();
    const id = inserted.id;

    if (input.classIds.length) {
      await tx.insert(lessonClasses).values(
        [...new Set(input.classIds)].map((classId) => ({ lessonId: id, classId })),
      );
    }

    if (input.objectives.length) {
      await tx.insert(lessonObjectives).values(
        input.objectives.map((objective, index) => ({
          lessonId: id,
          position: index + 1,
          description: objective.description,
          curriculumIndicatorId: clean(objective.curriculumIndicatorId),
          learningObjectiveId: clean(objective.learningObjectiveId),
        })),
      );
    }

    if (mappings.length) {
      await tx.insert(lessonCurriculumMappings).values(
        mappings.map((mapping) => ({ lessonId: id, ...mapping })),
      );
    }

    for (const section of input.sections) {
      const [sectionRow] = await tx
        .insert(lessonSections)
        .values({
          lessonId: id,
          position: section.position,
          title: section.title,
          content: clean(section.content),
          examples: section.examples.length ? JSON.stringify(section.examples) : null,
        })
        .$returningId();

      if (section.resources.length) {
        await tx.insert(lessonResources).values(
          section.resources.map((resource) => ({
            lessonSectionId: sectionRow.id,
            type: resource.type,
            url: resource.url,
            title: clean(resource.title),
          })),
        );
      }

      if (section.exercises.length) {
        await tx.insert(lessonExercises).values(
          section.exercises.map((exercise, index) => ({
            lessonId: id,
            sectionId: sectionRow.id,
            position: index + 1,
            prompt: exercise.prompt,
            expectedAnswer: clean(exercise.expectedAnswer),
            options: Array.isArray(exercise.options) && exercise.options.length ? exercise.options : null,
            exerciseType: exercise.exerciseType === "multi" || exercise.exerciseType === "order" ? exercise.exerciseType : "single",
          })),
        );
      }
    }

    return id;
  });

  await recordAdminAudit(context, "developer.lesson.create", "lesson", lessonId, {
    code: input.code,
    subjectId: input.subjectId,
    classCount: new Set(input.classIds).size,
    objectiveCount: input.objectives.length,
    mappingCount: mappings.length,
    sectionCount: input.sections.length,
  });

  return {
    id: lessonId,
    code: input.code,
    title: input.title,
    status: "draft",
    isPublished: false,
    classIds: [...new Set(input.classIds)],
    objectiveCount: input.objectives.length,
    mappingCount: mappings.length,
    sectionCount: input.sections.length,
  };
}

export async function getLessonCurriculum(lessonId: string) {
  const [lesson] = await db
    .select({ id: lessons.id, subjectId: lessons.subjectId, title: lessons.title })
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .limit(1);
  if (!lesson) notFound("Lesson");

  const [objectives, mappings] = await Promise.all([
    db
      .select({
        description: lessonObjectives.description,
        curriculumIndicatorId: lessonObjectives.curriculumIndicatorId,
        learningObjectiveId: lessonObjectives.learningObjectiveId,
      })
      .from(lessonObjectives)
      .where(eq(lessonObjectives.lessonId, lessonId))
      .orderBy(asc(lessonObjectives.position)),
    db
      .select({
        curriculumSubjectId: lessonCurriculumMappings.curriculumSubjectId,
        strandId: lessonCurriculumMappings.strandId,
        subStrandId: lessonCurriculumMappings.subStrandId,
        contentStandardId: lessonCurriculumMappings.contentStandardId,
        curriculumIndicatorId: lessonCurriculumMappings.curriculumIndicatorId,
        learningObjectiveId: lessonCurriculumMappings.learningObjectiveId,
        sourceReference: lessonCurriculumMappings.sourceReference,
      })
      .from(lessonCurriculumMappings)
      .where(eq(lessonCurriculumMappings.lessonId, lessonId)),
  ]);

  return { lesson: { id: lesson.id, title: lesson.title, subjectId: lesson.subjectId }, objectives, mappings };
}

export async function updateLessonCurriculum(
  lessonId: string,
  rawInput: unknown,
  context: DeveloperContext,
) {
  requireContentAdmin(context);
  const parsed = lessonCurriculumUpdateSchema.safeParse(rawInput);
  if (!parsed.success) invalid("Check the curriculum mapping fields and try again.");
  const input: LessonCurriculumUpdateInput = parsed.data;

  const [lesson] = await db
    .select({ id: lessons.id, subjectId: lessons.subjectId })
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .limit(1);
  if (!lesson) notFound("Lesson");

  const [mappings, objectives] = await Promise.all([
    Promise.all(input.mappings.map((mapping) => resolveMapping(mapping, lesson.subjectId))),
    Promise.all(
      input.objectives.map(async (objective) => {
        let curriculumIndicatorId = clean(objective.curriculumIndicatorId);
        const learningObjectiveId = clean(objective.learningObjectiveId);
        if (learningObjectiveId) {
          const [linkedObjective] = await db
            .select({
              id: learningObjectives.id,
              curriculumIndicatorId: learningObjectives.curriculumIndicatorId,
            })
            .from(learningObjectives)
            .where(eq(learningObjectives.id, learningObjectiveId))
            .limit(1);
          if (!linkedObjective) invalid("A lesson objective does not exist in the curriculum taxonomy.");
          if (!curriculumIndicatorId) curriculumIndicatorId = linkedObjective.curriculumIndicatorId;
          if (curriculumIndicatorId !== linkedObjective.curriculumIndicatorId) {
            invalid("The selected curriculum indicator does not match the learning objective.");
          }
        }
        if (curriculumIndicatorId) {
          const [indicator] = await db
            .select({ id: curriculumIndicators.id })
            .from(curriculumIndicators)
            .where(eq(curriculumIndicators.id, curriculumIndicatorId))
            .limit(1);
          if (!indicator) invalid("A lesson objective indicator does not exist in the curriculum taxonomy.");
        }
        return {
          description: objective.description,
          curriculumIndicatorId,
          learningObjectiveId,
        };
      }),
    ),
  ]);

  await db.transaction(async (tx) => {
    await tx.delete(lessonObjectives).where(eq(lessonObjectives.lessonId, lessonId));
    await tx.delete(lessonCurriculumMappings).where(eq(lessonCurriculumMappings.lessonId, lessonId));
    if (objectives.length) {
      await tx.insert(lessonObjectives).values(
        objectives.map((objective, index) => ({
          lessonId,
          position: index + 1,
          ...objective,
        })),
      );
    }
    if (mappings.length) {
      await tx.insert(lessonCurriculumMappings).values(
        mappings.map((mapping) => ({ lessonId, ...mapping })),
      );
    }
  });

  await recordAdminAudit(context, "developer.lesson.curriculum.update", "lesson", lessonId, {
    objectiveCount: objectives.length,
    mappingCount: mappings.length,
  });

  return getLessonCurriculum(lessonId);
}

/** Minimal RFC-4180 CSV parser for the controlled curriculum import. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < source.length; index++) {
    const character = source[index]!;
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') {
        field += '"';
        index++;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
      continue;
    }
    if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (character !== "\r") {
      field += character;
    }
  }
  row.push(field);
  rows.push(row);
  return rows.filter((cells) => cells.some((cell) => cell.trim().length > 0));
}

function toCamel(header: string): string {
  const trimmed = header.trim();
  const camel = trimmed.replace(/[^a-zA-Z0-9]+([a-zA-Z0-9])?/g, (_, character: string | undefined) =>
    character ? character.toUpperCase() : "",
  );
  const lowerFirst = (value: string) => value.charAt(0).toLowerCase() + value.slice(1);
  // SHOUTY_SNAKE_CASE has no lowercase letters, so lower-case it fully before
  // presenting the canonical camelCase field name.
  return /^[A-Z0-9]+(?:[^a-zA-Z0-9]+[A-Z0-9]+)*$/.test(trimmed)
    ? lowerFirst(camel).toLowerCase()
    : lowerFirst(camel);
}

const IMPORT_COLUMNS = [
  "framework", "version", "sourceReference", "sourceUrl",
  "educationLevelCode", "educationLevelName", "classCode", "className",
  "subjectCode", "subjectName", "strandCode", "strandName",
  "subStrandCode", "subStrandName", "contentStandardCode", "contentStandard",
  "indicatorCode", "indicator", "learningObjectiveCode", "learningObjective",
] as const;

type ImportResult = {
  importId: string | null;
  curriculumId: string;
  rowCount: number;
  createdCount: number;
  duplicateCount: number;
  errorCount: number;
  errors: Array<{ row: number; message: string }>;
};

/**
 * Dry runs still insert inside the transaction so every level is validated, then
 * throw this sentinel to roll the whole import back.
 */
class DryRunRollback extends Error {
  constructor(readonly result: ImportResult) {
    super("Dry run complete");
  }
}

export async function importCurriculumCsv(
  rawInput: unknown,
  context: DeveloperContext,
): Promise<ImportResult> {
  requireContentAdmin(context);
  const parsedInput = curriculumImportSchema.safeParse(rawInput);
  if (!parsedInput.success) {
    throw new AuthError("invalid_input", "Provide a curriculum CSV file.");
  }
  const { csv, dryRun } = parsedInput.data;
  const table = parseCsv(csv);
  if (table.length < 2) {
    throw new AuthError("invalid_input", "The CSV must include a header and at least one data row.");
  }

  const headers = table[0]!.map(toCamel);
  const missing = IMPORT_COLUMNS.filter((column) => !headers.includes(column));
  if (missing.length) {
    throw new AuthError(
      "invalid_input",
      `The CSV is missing required columns: ${missing.join(", ")}.`,
    );
  }
  const indexes = Object.fromEntries(
    IMPORT_COLUMNS.map((column) => [column, headers.indexOf(column)]),
  ) as Record<(typeof IMPORT_COLUMNS)[number], number>;

  const errors: Array<{ row: number; message: string }> = [];
  const rows: Array<{ number: number; data: CurriculumImportRow }> = [];
  const seen = new Set<string>();

  table.slice(1).forEach((cells, index) => {
    const rowNumber = index + 2;
    const candidate = Object.fromEntries(
      IMPORT_COLUMNS.map((column) => [column, cells[indexes[column]] ?? ""]),
    );
    const validated = curriculumImportRowSchema.safeParse(candidate);
    if (!validated.success) {
      errors.push({ row: rowNumber, message: "One or more fields failed validation." });
      return;
    }
    const key = [
      validated.data.framework, validated.data.version, validated.data.subjectCode,
      validated.data.strandCode ?? "", validated.data.subStrandCode ?? "",
      validated.data.contentStandardCode ?? "", validated.data.indicatorCode ?? "",
      validated.data.learningObjectiveCode ?? "",
    ].join("|");
    if (seen.has(key)) {
      errors.push({ row: rowNumber, message: "Duplicate record in the uploaded file." });
      return;
    }
    seen.add(key);
    rows.push({ number: rowNumber, data: validated.data });
  });

  const first = rows[0]?.data;
  if (!first) {
    throw new AuthError(
      "invalid_input",
      errors.length ? "No valid curriculum rows were found in the CSV." : "The CSV contained no data rows.",
    );
  }

  const curriculumCode = `${first.framework}-${first.version}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  if (!curriculumCode) invalid("The framework and version cannot form a curriculum code.");

  const result = await db
    .transaction(async (tx): Promise<ImportResult> => {
    let [curriculum] = await tx
      .select()
      .from(curricula)
      .where(eq(curricula.code, curriculumCode))
      .limit(1);
    // Reuse an existing curriculum when framework+version already exists under a
    // different code (e.g. core seed uses code "makenna-core" for makenna_core v1.0).
    if (!curriculum) {
      [curriculum] = await tx
        .select()
        .from(curricula)
        .where(and(eq(curricula.framework, first.framework), eq(curricula.version, first.version)))
        .limit(1);
    }
    if (!curriculum) {
      const [inserted] = await tx
        .insert(curricula)
        .values({
          code: curriculumCode,
          name: `${first.framework} ${first.version}`,
          framework: first.framework,
          version: first.version,
          status: "draft",
          description: `Imported from ${first.sourceReference}. No official codes are generated by MAKENNA LAB.`,
          sourceReference: first.sourceReference,
          sourceUrl: clean(first.sourceUrl),
        })
        .$returningId();
      [curriculum] = await tx.select().from(curricula).where(eq(curricula.id, inserted.id)).limit(1);
    }
    const curriculumId = curriculum?.id ?? "dry-run";

    let createdCount = 0;
    let duplicateCount = 0;

    for (const { number, data } of rows) {
      let [level] = await tx
        .select()
        .from(educationLevels)
        .where(eq(educationLevels.code, data.educationLevelCode))
        .limit(1);
      if (!level) {
        const [inserted] = await tx
          .insert(educationLevels)
          .values({
            code: data.educationLevelCode,
            name: data.educationLevelName,
            displayOrder: 999,
          })
          .$returningId();
        [level] = await tx
          .select()
          .from(educationLevels)
          .where(eq(educationLevels.id, inserted.id))
          .limit(1);
        createdCount++;
      }
      if (!level) continue;

      let [schoolClass] = await tx
        .select()
        .from(classes)
        .where(eq(classes.code, data.classCode))
        .limit(1);
      if (!schoolClass) {
        const [inserted] = await tx
          .insert(classes)
          .values({
            code: data.classCode,
            name: data.className,
            educationLevelId: level.id,
          })
          .$returningId();
        [schoolClass] = await tx.select().from(classes).where(eq(classes.id, inserted.id)).limit(1);
        createdCount++;
      }
      if (!schoolClass) continue;

      let [subject] = await tx
        .select()
        .from(subjects)
        .where(and(eq(subjects.curriculumId, curriculumId), eq(subjects.code, data.subjectCode)))
        .limit(1);
      if (!subject) {
        const [inserted] = await tx
          .insert(subjects)
          .values({
            curriculumId: curriculumId,
            code: data.subjectCode,
            name: data.subjectName,
            isActive: true,
            minAge: schoolClass.minAge ?? 5,
            maxAge: schoolClass.maxAge ?? 15,
          })
          .$returningId();
        [subject] = await tx.select().from(subjects).where(eq(subjects.id, inserted.id)).limit(1);
        createdCount++;
      }
      if (!subject) continue;

      let [curriculumSubject] = await tx
        .select()
        .from(curriculumSubjects)
        .where(
          and(
            eq(curriculumSubjects.curriculumId, curriculumId),
            eq(curriculumSubjects.subjectId, subject.id),
          ),
        )
        .limit(1);
      if (!curriculumSubject) {
        const [inserted] = await tx
          .insert(curriculumSubjects)
          .values({ curriculumId: curriculumId, subjectId: subject.id })
          .$returningId();
        [curriculumSubject] = await tx
          .select()
          .from(curriculumSubjects)
          .where(eq(curriculumSubjects.id, inserted.id))
          .limit(1);
        createdCount++;
      }
      if (!curriculumSubject) continue;

      let strandId: string | null = null;
      if (data.strandCode) {
        let [strand] = await tx
          .select()
          .from(strands)
          .where(
            and(
              eq(strands.curriculumSubjectId, curriculumSubject.id),
              eq(strands.code, data.strandCode),
            ),
          )
          .limit(1);
        if (!strand) {
          const [inserted] = await tx
            .insert(strands)
            .values({
              curriculumSubjectId: curriculumSubject.id,
              code: data.strandCode,
              name: data.strandName,
              sourceReference: data.sourceReference,
              sourceUrl: clean(data.sourceUrl),
            })
            .$returningId();
          [strand] = await tx.select().from(strands).where(eq(strands.id, inserted.id)).limit(1);
          createdCount++;
        }
        strandId = strand?.id ?? null;
      }
      if (data.strandCode && !strandId) {
        duplicateCount++;
        continue;
      }

      let subStrandId: string | null = null;
      if (data.subStrandCode) {
        if (!strandId) {
          errors.push({ row: number, message: "A sub-strand needs a strand code." });
          continue;
        }
        let [subStrand] = await tx
          .select()
          .from(subStrands)
          .where(and(eq(subStrands.strandId, strandId), eq(subStrands.code, data.subStrandCode)))
          .limit(1);
        if (!subStrand) {
          const [inserted] = await tx
            .insert(subStrands)
            .values({
              strandId,
              code: data.subStrandCode,
              name: data.subStrandName,
              sourceReference: data.sourceReference,
              sourceUrl: clean(data.sourceUrl),
            })
            .$returningId();
          [subStrand] = await tx
            .select()
            .from(subStrands)
            .where(eq(subStrands.id, inserted.id))
            .limit(1);
          createdCount++;
        }
        subStrandId = subStrand?.id ?? null;
      }
      if (data.subStrandCode && !subStrandId) {
        duplicateCount++;
        continue;
      }

      let contentStandardId: string | null = null;
      if (data.contentStandardCode) {
        if (!subStrandId) {
          errors.push({ row: number, message: "A content standard needs a sub-strand code." });
          continue;
        }
        let [standard] = await tx
          .select()
          .from(contentStandards)
          .where(
            and(
              eq(contentStandards.subStrandId, subStrandId),
              eq(contentStandards.indicatorCode, data.contentStandardCode),
            ),
          )
          .limit(1);
        if (!standard) {
          const [inserted] = await tx
            .insert(contentStandards)
            .values({
              subStrandId,
              indicatorCode: data.contentStandardCode,
              description: data.contentStandard,
              sourceReference: data.sourceReference,
              sourceUrl: clean(data.sourceUrl),
            })
            .$returningId();
          [standard] = await tx
            .select()
            .from(contentStandards)
            .where(eq(contentStandards.id, inserted.id))
            .limit(1);
          createdCount++;
        }
        contentStandardId = standard?.id ?? null;
      }
      if (data.contentStandardCode && !contentStandardId) {
        duplicateCount++;
        continue;
      }

      let indicatorId: string | null = null;
      if (data.indicatorCode) {
        if (!contentStandardId) {
          errors.push({ row: number, message: "An indicator needs a content standard code." });
          continue;
        }
        let [indicator] = await tx
          .select()
          .from(curriculumIndicators)
          .where(
            and(
              eq(curriculumIndicators.contentStandardId, contentStandardId),
              eq(curriculumIndicators.code, data.indicatorCode),
            ),
          )
          .limit(1);
        if (!indicator) {
          const [inserted] = await tx
            .insert(curriculumIndicators)
            .values({
              contentStandardId,
              code: data.indicatorCode,
              description: data.indicator,
              sourceReference: data.sourceReference,
              sourceUrl: clean(data.sourceUrl),
            })
            .$returningId();
          [indicator] = await tx
            .select()
            .from(curriculumIndicators)
            .where(eq(curriculumIndicators.id, inserted.id))
            .limit(1);
          createdCount++;
        }
        indicatorId = indicator?.id ?? null;
      }
      if (data.indicatorCode && !indicatorId) {
        duplicateCount++;
        continue;
      }

      if (data.learningObjectiveCode) {
        if (!indicatorId) {
          errors.push({ row: number, message: "A learning objective needs an indicator code." });
          continue;
        }
        let [objective] = await tx
          .select()
          .from(learningObjectives)
          .where(
            and(
              eq(learningObjectives.curriculumIndicatorId, indicatorId),
              eq(learningObjectives.code, data.learningObjectiveCode),
            ),
          )
          .limit(1);
        if (!objective) {
          const [inserted] = await tx
            .insert(learningObjectives)
            .values({
              curriculumIndicatorId: indicatorId,
              code: data.learningObjectiveCode,
              description: data.learningObjective,
              sourceReference: data.sourceReference,
              sourceUrl: clean(data.sourceUrl),
            })
            .$returningId();
          [objective] = await tx
            .select()
            .from(learningObjectives)
            .where(eq(learningObjectives.id, inserted.id))
            .limit(1);
          createdCount++;
        }
        if (!objective) duplicateCount++;
      }
    }

    const summary = {
      validRows: rows.length,
      createdCount,
      duplicateCount,
      errorCount: errors.length,
      dryRun,
    };
    let importId: string | null = null;
    if (!dryRun) {
      const [imported] = await tx
        .insert(curriculumImports)
        .values({
          curriculumId: curriculumId,
          framework: first.framework,
          version: first.version,
          sourceReference: first.sourceReference,
          sourceUrl: clean(first.sourceUrl),
          importedBy: context.user.id,
          status: errors.length ? "partial" : "completed",
          rowCount: table.length - 1,
          createdCount,
          duplicateCount,
          errorCount: errors.length,
          summary,
        })
        .$returningId();
      importId = imported.id;
    }

    const outcome: ImportResult = {
      importId,
      curriculumId: dryRun ? "dry-run" : curriculumId,
      rowCount: table.length - 1,
      createdCount,
      duplicateCount,
      errorCount: errors.length,
      errors,
    };
    // Everything above ran for real so each level was validated; undo it now.
    if (dryRun) throw new DryRunRollback(outcome);
    return outcome;
  })
    .catch((error: unknown): ImportResult => {
      if (error instanceof DryRunRollback) return error.result;
      throw error;
    });

  if (!dryRun) {
    await recordAdminAudit(context, "developer.curriculum.import", "curriculum", result.curriculumId, {
      importId: result.importId,
      rowCount: result.rowCount,
      createdCount: result.createdCount,
      duplicateCount: result.duplicateCount,
      errorCount: result.errorCount,
    });
  }

  return result;
}

/** Used by smoke tests to remove data created by a curriculum import. */
export async function deleteImportedCurriculum(curriculumId: string): Promise<void> {
  await db.delete(curricula).where(eq(curricula.id, curriculumId));
}

export async function curriculumImportCount(curriculumId: string): Promise<number> {
  const [row] = await db
    .select({ value: sql<number>`count(*)` })
    .from(curriculumImports)
    .where(eq(curriculumImports.curriculumId, curriculumId))
    .limit(1);
  return Number(row?.value ?? 0);
}
