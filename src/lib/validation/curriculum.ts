import { z } from "zod";

import { optionalHttpUrl, resourceUrl } from "@/lib/validation/common";

/** Validation for Phase 8 curriculum hierarchy, controlled imports and lesson building. */

const id = z.string().trim().min(1).max(36);
const optionalId = z.string().trim().max(36).optional().or(z.literal(""));
const shortText = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().max(max).optional();
const age = z.number().int().min(3).max(18);
const position = z.number().int().min(1).max(500);
const sourceUrl = optionalHttpUrl;

const lessonObjectiveSchema = z.object({
  description: shortText(2000),
  curriculumIndicatorId: optionalId,
  learningObjectiveId: optionalId,
});

const lessonCurriculumMappingSchema = z.object({
  curriculumSubjectId: id,
  strandId: optionalId,
  subStrandId: optionalId,
  contentStandardId: optionalId,
  curriculumIndicatorId: optionalId,
  learningObjectiveId: optionalId,
  sourceReference: optionalText(4000),
});

export const lessonCreateSchema = z.object({
  code: shortText(60).regex(/^[a-z0-9-_]+$/),
  title: shortText(200),
  description: optionalText(4000),
  subjectId: id,
  classIds: z.array(id).max(20).default([]),
  minAge: age.default(5),
  maxAge: age.default(15),
  difficulty: z.number().int().min(1).max(5).default(1),
  estimatedMinutes: z.number().int().min(1).max(240).default(15),
  xpReward: z.number().int().min(0).max(500).default(20),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  objectives: z.array(lessonObjectiveSchema).max(30).default([]),
  mappings: z.array(lessonCurriculumMappingSchema).max(30).default([]),
  sections: z
    .array(
      z.object({
        position,
        title: shortText(200),
        content: optionalText(20_000),
        examples: z.array(shortText(2000)).max(20).default([]),
        resources: z
          .array(
            z.object({
              type: z.enum(["image", "audio", "video", "pdf", "text"]),
              url: resourceUrl,
              title: optionalText(200),
            }),
          )
          .max(20)
          .default([]),
        exercises: z
          .array(
            z.object({
              prompt: shortText(2000),
              expectedAnswer: optionalText(2000),
              options: z.array(shortText(500)).max(10).default([]),
              exerciseType: z.enum(["single", "multi", "order"]).default("single"),
            }),
          )
          .max(20)
          .default([]),
      }),
    )
    .max(30)
    .default([]),
});

export type LessonCreateInput = z.infer<typeof lessonCreateSchema>;

export const lessonCurriculumUpdateSchema = z.object({
  objectives: z.array(lessonObjectiveSchema).max(30).default([]),
  mappings: z.array(lessonCurriculumMappingSchema).max(30).default([]),
});

export type LessonCurriculumUpdateInput = z.infer<typeof lessonCurriculumUpdateSchema>;

export const subjectStatusSchema = z.object({
  isActive: z.boolean(),
});

export const curriculumImportSchema = z.object({
  csv: z.string().trim().min(1).max(2_000_000),
  dryRun: z.boolean().default(false),
});

export const curriculumImportRowSchema = z.object({
  framework: shortText(60).regex(/^[a-z0-9_-]+$/),
  version: shortText(20),
  sourceReference: shortText(4000),
  sourceUrl,
  educationLevelCode: shortText(20).regex(/^[a-z0-9_]+$/),
  educationLevelName: shortText(100),
  classCode: shortText(40).regex(/^[a-z0-9-]+$/),
  className: shortText(150),
  subjectCode: shortText(40).regex(/^[a-z0-9-]+$/),
  subjectName: shortText(120),
  strandCode: optionalText(60),
  strandName: shortText(120),
  subStrandCode: optionalText(60),
  subStrandName: shortText(150),
  contentStandardCode: optionalText(60),
  contentStandard: shortText(4000),
  indicatorCode: optionalText(60),
  indicator: optionalText(4000),
  learningObjectiveCode: optionalText(60),
  learningObjective: shortText(4000),
});

export type CurriculumImportRow = z.infer<typeof curriculumImportRowSchema>;
