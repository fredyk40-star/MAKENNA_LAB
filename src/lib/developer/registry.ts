import "server-only";

import type { AnyColumn } from "drizzle-orm";
import type { MySqlTable } from "drizzle-orm/mysql-core";
import { z } from "zod";

import {
  achievements,
  ageGroups,
  aiGenerationJobs,
  auditLogs,
  badges,
  certificateTemplates,
  rewardRules,
  aiModelConfigs,
  aiPrompts,
  announcements,
  certificates,
  classes,
  contentStandards,
  curricula,
  curriculumImports,
  curriculumIndicators,
  curriculumSubjects,
  educationLevels,
  featureFlags,
  games,
  gameQuestions,
  learningObjectives,
  lessonClasses,
  lessonCurriculumMappings,
  lessonExercises,
  lessonObjectives,
  lessons,
  notifications as notificationTable,
  permissionDefinitions,
  quizzes,
  roles,
  strands,
  subjects,
  subStrands,
} from "@/lib/db/schema";
import { parseJsonObject, resourceSchemas } from "@/lib/validation/developer-resources";

/**
 * Server-side catalogue registry used by the generic CRUD API. Each resource
 * declares its table, validation schema, searchable fields and public fields;
 * everything else is identical across resources.
 */
export type CrudResource = {
  table: MySqlTable;
  label: string;
  schema: z.ZodTypeAny;
  fields: string[];
  publicFields: string[];
  searchFields: string[];
  filterField?: string;
  filterParser?: (value: string) => unknown;
  orderField?: string;
  transforms?: Record<string, (value: unknown) => unknown>;
  readonly?: boolean;
  map?: (row: Record<string, unknown>) => Record<string, unknown>;
};

function pick(input: Record<string, unknown>, keys: string[]): Record<string, unknown> {
  return Object.fromEntries(
    keys.filter((key) => input[key] !== undefined).map((key) => [key, input[key]]),
  );
}

function jsonTransform(value: unknown): unknown {
  return parseJsonObject(typeof value === "string" ? value : undefined);
}

function jsonObjectTransform(value: unknown): unknown {
  return parseJsonObject(typeof value === "string" ? value : undefined) ?? {};
}

/** Parses any JSON text value, preserving strings and arrays as authored. */
function jsonValueTransform(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function dateTransform(value: unknown): unknown {
  return value instanceof Date ? value : new Date(String(value));
}

function nullableText(value: unknown): unknown {
  return value === undefined || value === null || value === "" ? null : String(value);
}

const redactConfig = (value: unknown): unknown => {
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [
      key,
      /key|secret|token|password|authorization/i.test(key) ? "[redacted]" : item,
    ]),
  );
};

const boolFilter = (value: string): boolean => value === "true" || value === "1";

export const crudResources: Record<string, CrudResource> = {
  roles: {
    table: roles,
    label: "Role",
    schema: resourceSchemas.roles,
    fields: ["code", "name", "description"],
    publicFields: ["id", "code", "name", "description", "createdAt", "updatedAt"],
    searchFields: ["code", "name"],
    orderField: "name",
  },
  permissions: {
    table: permissionDefinitions,
    label: "Permission",
    schema: resourceSchemas.permissions,
    fields: ["code", "name", "description"],
    publicFields: ["id", "code", "name", "description", "createdAt", "updatedAt"],
    searchFields: ["code", "name"],
    orderField: "code",
  },
  curriculum: {
    table: curricula,
    label: "Curriculum",
    schema: resourceSchemas.curriculum,
    fields: ["code", "name", "framework", "version", "status", "description", "sourceReference", "sourceUrl"],
    publicFields: [
      "id", "code", "name", "framework", "version", "status", "description",
      "sourceReference", "sourceUrl", "createdAt", "updatedAt",
    ],
    searchFields: ["code", "name", "framework", "description", "sourceReference"],
    filterField: "status",
    transforms: { sourceUrl: nullableText },
    orderField: "name",
  },
  educationLevels: {
    table: educationLevels,
    label: "Education level",
    schema: resourceSchemas.educationLevels,
    fields: ["code", "name", "displayOrder"],
    publicFields: ["id", "code", "name", "displayOrder", "createdAt"],
    searchFields: ["code", "name"],
    orderField: "displayOrder",
  },
  classes: {
    table: classes,
    label: "School class",
    schema: resourceSchemas.classes,
    fields: ["code", "name", "educationLevelId", "minAge", "maxAge"],
    publicFields: ["id", "code", "name", "educationLevelId", "minAge", "maxAge", "createdAt"],
    searchFields: ["code", "name"],
    filterField: "educationLevelId",
    orderField: "code",
  },
  ageGroups: {
    table: ageGroups,
    label: "Age group",
    schema: resourceSchemas.ageGroups,
    fields: ["code", "name", "minAge", "maxAge"],
    publicFields: ["id", "code", "name", "minAge", "maxAge", "createdAt"],
    searchFields: ["code", "name"],
    orderField: "minAge",
  },
  subjects: {
    table: subjects,
    label: "Subject",
    schema: resourceSchemas.subjects,
    fields: [
      "curriculumId", "code", "name", "description", "displayOrder", "iconName",
      "color", "isActive", "minAge", "maxAge",
    ],
    publicFields: [
      "id", "curriculumId", "code", "name", "description", "displayOrder",
      "iconName", "color", "isActive", "minAge", "maxAge", "createdAt",
    ],
    searchFields: ["code", "name", "description"],
    filterField: "isActive",
    filterParser: boolFilter,
    orderField: "displayOrder",
  },
  curriculumSubjects: {
    table: curriculumSubjects,
    label: "Curriculum subject",
    schema: resourceSchemas.curriculumSubjects,
    fields: ["curriculumId", "subjectId"],
    publicFields: ["id", "curriculumId", "subjectId", "createdAt"],
    searchFields: ["curriculumId", "subjectId"],
    filterField: "subjectId",
    orderField: "createdAt",
  },
  strands: {
    table: strands,
    label: "Strand",
    schema: resourceSchemas.strands,
    fields: ["curriculumSubjectId", "code", "name", "description", "sourceReference", "sourceUrl"],
    publicFields: [
      "id", "curriculumSubjectId", "code", "name", "description",
      "sourceReference", "sourceUrl", "createdAt",
    ],
    searchFields: ["code", "name", "description", "sourceReference"],
    filterField: "curriculumSubjectId",
    transforms: { sourceUrl: nullableText },
    orderField: "name",
  },
  subStrands: {
    table: subStrands,
    label: "Sub-strand",
    schema: resourceSchemas.subStrands,
    fields: ["strandId", "code", "name", "description", "sourceReference", "sourceUrl"],
    publicFields: [
      "id", "strandId", "code", "name", "description",
      "sourceReference", "sourceUrl", "createdAt",
    ],
    searchFields: ["code", "name", "description", "sourceReference"],
    filterField: "strandId",
    transforms: { sourceUrl: nullableText },
    orderField: "name",
  },
  contentStandards: {
    table: contentStandards,
    label: "Content standard",
    schema: resourceSchemas.contentStandards,
    fields: ["subStrandId", "indicatorCode", "description", "sourceReference", "sourceUrl"],
    publicFields: [
      "id", "subStrandId", "indicatorCode", "description",
      "sourceReference", "sourceUrl", "createdAt",
      "subjectName", "curriculumName", "gradeLabel", "strandName", "subStrandName", "name",
    ],
    searchFields: ["indicatorCode", "description", "sourceReference"],
    filterField: "subStrandId",
    transforms: { sourceUrl: nullableText },
    orderField: "indicatorCode",
  },
  curriculumIndicators: {
    table: curriculumIndicators,
    label: "Curriculum indicator",
    schema: resourceSchemas.curriculumIndicators,
    fields: ["contentStandardId", "code", "description", "sourceReference", "sourceUrl"],
    publicFields: [
      "id", "contentStandardId", "code", "description",
      "sourceReference", "sourceUrl", "createdAt",
      "subjectName", "curriculumName", "gradeLabel", "strandName", "subStrandName",
      "standardCode", "standardDescription", "name",
    ],
    searchFields: ["code", "description", "sourceReference"],
    filterField: "contentStandardId",
    transforms: { sourceUrl: nullableText },
    orderField: "code",
  },
  learningObjectives: {
    table: learningObjectives,
    label: "Learning objective",
    schema: resourceSchemas.learningObjectives,
    fields: ["curriculumIndicatorId", "code", "description", "sourceReference", "sourceUrl"],
    publicFields: [
      "id", "curriculumIndicatorId", "code", "description",
      "sourceReference", "sourceUrl", "createdAt",
    ],
    searchFields: ["code", "description", "sourceReference"],
    transforms: { sourceUrl: nullableText },
    orderField: "description",
  },
  lessons: {
    table: lessons,
    label: "Lesson",
    schema: resourceSchemas.lessons,
    fields: [
      "subjectId", "code", "title", "description", "difficulty", "estimatedMinutes",
      "isPublished", "sortOrder", "minAge", "maxAge", "xpReward", "status", "translations",
    ],
    publicFields: [
      "id", "subjectId", "code", "title", "description", "difficulty",
      "estimatedMinutes", "isPublished", "sortOrder", "minAge", "maxAge",
      "xpReward", "status", "translations", "submittedAt", "reviewedAt", "archivedAt", "createdAt", "updatedAt",
    ],
    searchFields: ["code", "title", "description"],
    filterField: "status",
    orderField: "sortOrder",
    transforms: { translations: jsonTransform },
  },
  quizzes: {
    table: quizzes,
    label: "Quiz",
    schema: resourceSchemas.quizzes,
    fields: [
      "curriculumSubjectId", "curriculumTopicId", "curriculumTopicType", "code", "title", "description", "difficulty",
      "timeLimitSeconds", "passingScore", "isPublished", "sortOrder", "minAge",
      "maxAge", "xpReward", "assessmentMode", "topic", "shuffleQuestions",
      "shuffleOptions", "maxAttempts", "cooldownMinutes",
    ],
    publicFields: [
      "id", "curriculumSubjectId", "curriculumTopicId", "curriculumTopicType", "code", "title", "description", "difficulty",
      "timeLimitSeconds", "passingScore", "isPublished", "sortOrder", "minAge",
      "maxAge", "xpReward", "assessmentMode", "topic", "shuffleQuestions",
      "shuffleOptions", "maxAttempts", "cooldownMinutes", "createdAt", "updatedAt",
    ],
    searchFields: ["code", "title", "description", "topic"],
    filterField: "isPublished",
    filterParser: boolFilter,
    orderField: "sortOrder",
  },
  games: {
    table: games,
    label: "Game",
    schema: resourceSchemas.games,
    fields: [
      "code", "title", "description", "rewardXp", "gameType", "minAge", "maxAge",
      "displayOrder", "isActive", "instructions", "config",
    ],
    publicFields: [
      "id", "code", "title", "description", "rewardXp", "gameType", "minAge",
      "maxAge", "displayOrder", "isActive", "instructions", "config", "createdAt",
    ],
    searchFields: ["code", "title", "gameType"],
    filterField: "isActive",
    filterParser: boolFilter,
    orderField: "displayOrder",
    transforms: { config: jsonObjectTransform },
  },
  gameQuestions: {
    table: gameQuestions,
    label: "Game question",
    schema: resourceSchemas.gameQuestions,
    fields: [
      "gameId", "position", "prompt", "passage", "image", "choices", "buckets",
      "ordered", "answer", "pairId", "explanation", "isActive",
    ],
    publicFields: [
      "id", "gameId", "position", "prompt", "passage", "image", "choices",
      "buckets", "ordered", "answer", "pairId", "explanation", "isActive",
      "createdAt",
    ],
    searchFields: ["prompt", "explanation", "pairId"],
    filterField: "isActive",
    filterParser: boolFilter,
    orderField: "position",
    transforms: {
      choices: jsonValueTransform,
      buckets: jsonValueTransform,
      answer: jsonValueTransform,
    },
  },
  achievements: {
    table: achievements,
    label: "Achievement",
    schema: resourceSchemas.achievements,
    fields: ["code", "title", "description", "iconName", "minAge", "maxAge", "displayOrder", "isActive"],
    publicFields: ["id", "code", "title", "description", "iconName", "minAge", "maxAge", "displayOrder", "isActive", "createdAt"],
    searchFields: ["code", "title", "description"],
    filterField: "isActive",
    filterParser: boolFilter,
    orderField: "displayOrder",
  },
  badges: {
    table: badges,
    label: "Badge",
    schema: resourceSchemas.badges,
    fields: [
      "code", "title", "description", "iconName", "criteria", "rewardXp",
      "rewardStars", "minAge", "maxAge", "displayOrder", "isActive",
    ],
    publicFields: [
      "id", "code", "title", "description", "iconName", "criteria", "rewardXp",
      "rewardStars", "minAge", "maxAge", "displayOrder", "isActive", "createdAt", "updatedAt",
    ],
    searchFields: ["code", "title", "description"],
    filterField: "isActive",
    filterParser: boolFilter,
    orderField: "displayOrder",
    transforms: { criteria: jsonObjectTransform },
  },
  rewardRules: {
    table: rewardRules,
    label: "Reward rule",
    schema: resourceSchemas.rewardRules,
    fields: ["code", "actionKey", "description", "xpAmount", "starsAmount", "maxPerDay", "isActive"],
    publicFields: [
      "id", "code", "actionKey", "description", "xpAmount", "starsAmount",
      "maxPerDay", "isActive", "createdAt", "updatedAt",
    ],
    searchFields: ["code", "actionKey", "description"],
    filterField: "isActive",
    filterParser: boolFilter,
    orderField: "code",
  },
  certificateTemplates: {
    table: certificateTemplates,
    label: "Certificate template",
    schema: resourceSchemas.certificateTemplates,
    fields: ["code", "title", "description", "criteria", "isActive", "displayOrder"],
    publicFields: [
      "id", "code", "title", "description", "criteria", "isActive", "displayOrder", "createdAt", "updatedAt",
    ],
    searchFields: ["code", "title", "description"],
    filterField: "isActive",
    filterParser: boolFilter,
    orderField: "displayOrder",
    transforms: { criteria: jsonObjectTransform },
  },
  certificates: {
    table: certificates,
    label: "Certificate",
    schema: resourceSchemas.certificates,
    fields: ["childId", "code", "title", "issuedAt", "metadata"],
    publicFields: ["id", "childId", "code", "title", "issuedAt", "metadata", "createdAt"],
    searchFields: ["code", "title", "childId"],
    transforms: { issuedAt: dateTransform, metadata: jsonTransform },
    orderField: "issuedAt",
  },
  announcements: {
    table: announcements,
    label: "Announcement",
    schema: resourceSchemas.announcements,
    fields: ["code", "title", "body", "audience", "isPublished"],
    publicFields: ["id", "code", "title", "body", "audience", "isPublished", "publishedAt", "createdAt", "updatedAt"],
    searchFields: ["code", "title", "body"],
    filterField: "audience",
    orderField: "createdAt",
  },
  featureFlags: {
    table: featureFlags,
    label: "Feature flag",
    schema: resourceSchemas.featureFlags,
    fields: ["key", "enabled", "rolloutPercent", "description"],
    publicFields: ["id", "key", "enabled", "rolloutPercent", "description", "createdAt", "updatedAt"],
    searchFields: ["key", "description"],
    filterField: "enabled",
    filterParser: boolFilter,
    orderField: "key",
  },
  aiPrompts: {
    table: aiPrompts,
    label: "AI prompt",
    schema: resourceSchemas.aiPrompts,
    fields: ["code", "name", "generatorKey", "category", "description", "systemPrompt", "userPromptTemplate", "version", "isActive"],
    publicFields: [
      "id", "code", "name", "generatorKey", "category", "description",
      "systemPrompt", "userPromptTemplate", "version", "isActive", "createdAt", "updatedAt",
    ],
    searchFields: ["code", "name", "generatorKey", "category"],
    orderField: "name",
  },
  aiModels: {
    table: aiModelConfigs,
    label: "AI model",
    schema: resourceSchemas.aiModels,
    fields: ["provider", "modelName", "config", "isActive"],
    publicFields: ["id", "provider", "modelName", "config", "isActive", "createdAt", "updatedAt"],
    searchFields: ["provider", "modelName"],
    filterField: "isActive",
    filterParser: boolFilter,
    transforms: { config: jsonTransform },
    orderField: "provider",
    map: (row) => ({ ...row, config: redactConfig(row.config) }),
  },
  aiJobs: {
    table: aiGenerationJobs,
    label: "AI generation job",
    schema: resourceSchemas.aiJobs,
    fields: ["jobType", "generationType", "status", "payload"],
    publicFields: [
      "id", "userId", "jobType", "generationType", "status", "subjectId", "ageGroupId",
      "promptCode", "promptVersion", "modelName", "tokensInput", "tokensOutput", "tokensTotal",
      "progress", "attempts", "errorDetails", "resultContentId", "startedAt", "completedAt",
      "payload", "createdAt", "updatedAt",
    ],
    searchFields: ["jobType", "generationType", "status", "promptCode", "modelName"],
    filterField: "status",
    transforms: { payload: jsonTransform },
    orderField: "createdAt",
  },
  lessonClasses: {
    table: lessonClasses,
    label: "Lesson class mapping",
    schema: z.object({}).passthrough(),
    fields: [],
    publicFields: ["id", "lessonId", "classId", "createdAt"],
    searchFields: ["lessonId", "classId"],
    readonly: true,
  },
  lessonCurriculumMappings: {
    table: lessonCurriculumMappings,
    label: "Lesson curriculum mapping",
    schema: z.object({}).passthrough(),
    fields: [],
    publicFields: [
      "id", "lessonId", "curriculumId", "curriculumSubjectId", "strandId",
      "subStrandId", "contentStandardId", "curriculumIndicatorId",
      "learningObjectiveId", "sourceReference", "createdAt",
    ],
    searchFields: ["lessonId", "curriculumId", "sourceReference"],
    readonly: true,
  },
  lessonExercises: {
    table: lessonExercises,
    label: "Lesson exercise",
    schema: z.object({}).passthrough(),
    fields: [],
    publicFields: ["id", "lessonId", "sectionId", "position", "prompt", "expectedAnswer", "createdAt"],
    searchFields: ["prompt", "lessonId"],
    orderField: "position",
    readonly: true,
  },
  lessonObjectives: {
    table: lessonObjectives,
    label: "Lesson objective",
    schema: z.object({}).passthrough(),
    fields: [],
    publicFields: [
      "id", "lessonId", "curriculumIndicatorId", "learningObjectiveId",
      "position", "description", "createdAt",
    ],
    searchFields: ["description", "lessonId"],
    orderField: "position",
    readonly: true,
  },
  curriculumImports: {
    table: curriculumImports,
    label: "Curriculum import",
    schema: z.object({}).passthrough(),
    fields: [],
    publicFields: [
      "id", "curriculumId", "framework", "version", "sourceReference", "sourceUrl",
      "importedBy", "status", "rowCount", "createdCount", "duplicateCount",
      "errorCount", "summary", "createdAt",
    ],
    searchFields: ["framework", "version", "sourceReference", "importedBy"],
    orderField: "createdAt",
    readonly: true,
  },
  auditLogs: {
    table: auditLogs,
    label: "Audit log",
    schema: z.object({}).passthrough(),
    fields: [],
    publicFields: ["id", "actorType", "actorId", "action", "entityType", "entityId", "details", "ipAddress", "createdAt"],
    searchFields: ["action", "entityType", "entityId", "actorId"],
    filterField: "entityType",
    orderField: "createdAt",
    readonly: true,
  },
  notifications: {
    table: notificationTable,
    label: "Notification",
    schema: resourceSchemas.notifications,
    fields: ["userId", "type", "title", "body", "read"],
    publicFields: ["id", "userId", "type", "title", "body", "read", "readAt", "createdAt"],
    searchFields: ["title", "body", "userId", "type"],
    filterField: "read",
    filterParser: boolFilter,
    orderField: "createdAt",
  },
};

export function getCrudResource(key: string): CrudResource {
  const resource = crudResources[key];
  if (!resource) {
    throw new Error(`Unknown developer resource: ${key}`);
  }
  return resource;
}

export function buildValues(resource: CrudResource, input: Record<string, unknown>): Record<string, unknown> {
  const values = pick(input, resource.fields);
  for (const [field, transform] of Object.entries(resource.transforms ?? {})) {
    if (values[field] !== undefined) {
      values[field] = transform(values[field]);
    }
  }
  return values;
}

export function mapRow(resource: CrudResource, row: Record<string, unknown>): Record<string, unknown> {
  const mapped = pick(row, resource.publicFields);
  return resource.map ? resource.map(mapped) : mapped;
}

export function columnsOf(resource: CrudResource): Record<string, AnyColumn> {
  return resource.table as unknown as Record<string, AnyColumn>;
}
