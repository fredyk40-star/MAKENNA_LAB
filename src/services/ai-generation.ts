import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { and, asc, desc, eq, gte, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";

import { generatedContentHash, generatedContentHashMatches } from "@/lib/ai/content-hash";
import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import type { ContentAudience, ContentKind } from "@/lib/notifications/publish";
import { publishedContentChildUrl } from "@/lib/notifications/publish";
import { publishEventKey } from "@/lib/notifications/idempotency";
import {
  ageGroups,
  aiGeneratedContent,
  aiGenerationJobs,
  aiModelConfigs,
  aiPrompts,
  aiSafetyEvents,
  aiUsageLogs,
  contentStandards,
  curriculumIndicators,
  curriculumSubjects,
  educationLevels,
  classes,
  lessonClasses,
  lessonCurriculumMappings,
  lessonExercises,
  lessonObjectives,
  lessonResources,
  lessonSections,
  lessons,
  questionOptions,
  questions,
  quizzes,
  strands,
  subStrands,
  subjects,
  users,
} from "@/lib/db/schema";
import { recordAdminAudit } from "@/lib/developer/audit";
import type { DeveloperContext, ListResult } from "@/lib/developer/dto";
import type { AdminListInput } from "@/services/developer-admin";
import type { ContentNotificationSummary } from "@/services/content-notifications";
import { notifyPublishedContent, resolveAllParentAudience, resolveClassAudience } from "@/services/content-notifications";
import {
  generatedContentEditSchema,
  generationRequestSchema,
  lessonOutputSchema,
  materialOutputSchema,
  moderationOutputSchema,
  promptCreateSchema,
  promptVersionSchema,
  quizOutputSchema,
  regenerateSectionSchema,
  type BulkGenerateLessonsInput,
  type GenerationRequest,
  type RegenerateSection,
} from "@/lib/validation/ai";
import {
  AiProviderError,
  aiConfigurationIssue,
  assertAiConfigured,
  generateAiJson,
  isAiConfigured,
  redactAiSecrets,
  resolveAiModelName,
  resolveAiProvider,
  type AiProviderName,
  type GeminiResponseSchema,
  type GeminiUsage,
} from "@/services/ai-provider";

/** Phase 9: drafts, jobs, prompt versions, moderation and safe publishing. */

/**
 * Thrown when the provider returned JSON that failed the output schema. Carries
 * the provider usage so token accounting is not lost on a validation failure.
 */
class AiOutputValidationError extends AuthError {
  readonly usage?: GeminiUsage;

  constructor(message: string, usage?: GeminiUsage) {
    super("provider_error", message);
    this.name = "AiOutputValidationError";
    this.usage = usage;
  }
}

const GUARDRAILS = [
  "You create draft educational material for Ghanaian learners.",
  "Use age-appropriate language, clear objectives and Ghana-relevant examples such as local markets, farms, transport, festivals, community life and classroom activities.",
  "Use correct, checkable maths and science. Show working where it helps learning.",
  "Align every objective to the supplied curriculum text. Never invent or guess official NaCCA/GES codes, framework names or source references.",
  "If a curriculum indicator has no verified code, describe its text instead of assigning a code.",
  "All output is a draft for administrator review. Be concise, accurate and encouraging.",
  "Return only valid JSON that matches the requested shape.",
].join(" ");

const GENERATOR_KEYS = {
  lesson: "lesson_generation",
  quiz: "quiz_generation",
  material: "material_generation",
  moderation: "moderation_generation",
} as const;

const OUTPUT_SCHEMAS = {
  lesson: lessonOutputSchema,
  quiz: quizOutputSchema,
  material: materialOutputSchema,
} as const;

const SECTION_SCHEMAS: Record<RegenerateSection, z.ZodTypeAny> = {
  title: lessonOutputSchema.shape.title,
  introduction: lessonOutputSchema.shape.introduction,
  objectives: lessonOutputSchema.shape.objectives,
  explanations: lessonOutputSchema.shape.explanations,
  examples: lessonOutputSchema.shape.examples,
  activities: lessonOutputSchema.shape.activities,
  summary: lessonOutputSchema.shape.summary,
  revisionQuestions: lessonOutputSchema.shape.revisionQuestions,
  quizQuestions: lessonOutputSchema.shape.quizQuestions,
  worksheets: materialOutputSchema.shape.worksheets,
  revisionNotes: materialOutputSchema.shape.revisionNotes,
  flashcards: materialOutputSchema.shape.flashcards,
  vocabulary: materialOutputSchema.shape.vocabulary,
  additionalExamples: materialOutputSchema.shape.additionalExamples,
};

const str: GeminiResponseSchema = { type: "STRING" };
const int: GeminiResponseSchema = { type: "INTEGER" };
const bool: GeminiResponseSchema = { type: "BOOLEAN" };
const strArray: GeminiResponseSchema = { type: "ARRAY", items: str };

const questionJsonSchema: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    type: {
      type: "STRING",
      enum: ["mcq", "true_false", "fill_blank", "matching", "short_answer"],
    },
    prompt: str,
    options: strArray,
    correctAnswer: str,
    explanation: str,
    marks: int,
  },
  required: ["type", "prompt", "correctAnswer", "explanation", "marks"],
};

const lessonJsonSchema: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    title: str,
    introduction: str,
    objectives: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { text: str, indicatorText: str }, required: ["text"] },
      minItems: 2,
      maxItems: 10,
    },
    explanations: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { heading: str, content: str }, required: ["heading", "content"] },
      minItems: 1,
      maxItems: 10,
    },
    examples: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { scenario: str, working: str }, required: ["scenario", "working"] },
      minItems: 1,
      maxItems: 10,
    },
    activities: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { title: str, instructions: str, durationMinutes: int },
        required: ["title", "instructions", "durationMinutes"],
      },
      minItems: 1,
      maxItems: 8,
    },
    summary: str,
    revisionQuestions: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { prompt: str, answer: str }, required: ["prompt", "answer"] },
      minItems: 2,
      maxItems: 30,
    },
    quizQuestions: { type: "ARRAY", items: questionJsonSchema, minItems: 2, maxItems: 30 },
  },
  required: [
    "title",
    "introduction",
    "objectives",
    "explanations",
    "examples",
    "activities",
    "summary",
    "revisionQuestions",
    "quizQuestions",
  ],
};

const quizJsonSchema: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    title: str,
    introduction: str,
    questions: { type: "ARRAY", items: questionJsonSchema, minItems: 5, maxItems: 20 },
    summary: str,
  },
  required: ["title", "questions"],
};

const materialJsonSchema: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    summary: str,
    worksheets: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: str,
          instructions: str,
          items: {
            type: "ARRAY",
            items: { type: "OBJECT", properties: { prompt: str, answer: str }, required: ["prompt"] },
            minItems: 1,
            maxItems: 20,
          },
        },
        required: ["title", "instructions", "items"],
      },
      minItems: 1,
      maxItems: 8,
    },
    revisionNotes: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { title: str, content: str }, required: ["title", "content"] },
      minItems: 1,
      maxItems: 10,
    },
    flashcards: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { front: str, back: str }, required: ["front", "back"] },
      minItems: 2,
      maxItems: 30,
    },
    vocabulary: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { term: str, definition: str, example: str },
        required: ["term", "definition"],
      },
      minItems: 1,
      maxItems: 20,
    },
    additionalExamples: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { prompt: str, explanation: str }, required: ["prompt", "explanation"] },
      minItems: 1,
      maxItems: 15,
    },
  },
  required: ["summary", "worksheets", "revisionNotes", "flashcards", "vocabulary", "additionalExamples"],
};

const moderationJsonSchema: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    safe: bool,
    severity: { type: "STRING", enum: ["low", "medium", "high"] },
    categories: strArray,
    reasons: strArray,
  },
  required: ["safe", "severity", "categories", "reasons"],
};

const OUTPUT_JSON_SCHEMAS: Record<keyof typeof OUTPUT_SCHEMAS, GeminiResponseSchema> = {
  lesson: lessonJsonSchema,
  quiz: quizJsonSchema,
  material: materialJsonSchema,
};

const SECTION_JSON_SCHEMAS: Record<RegenerateSection, GeminiResponseSchema> = {
  title: str,
  introduction: str,
  objectives: lessonJsonSchema.properties!.objectives!,
  explanations: lessonJsonSchema.properties!.explanations!,
  examples: lessonJsonSchema.properties!.examples!,
  activities: lessonJsonSchema.properties!.activities!,
  summary: str,
  revisionQuestions: lessonJsonSchema.properties!.revisionQuestions!,
  quizQuestions: lessonJsonSchema.properties!.quizQuestions!,
  worksheets: materialJsonSchema.properties!.worksheets!,
  revisionNotes: materialJsonSchema.properties!.revisionNotes!,
  flashcards: materialJsonSchema.properties!.flashcards!,
  vocabulary: materialJsonSchema.properties!.vocabulary!,
  additionalExamples: materialJsonSchema.properties!.additionalExamples!,
};

export type AiJobDto = {
  id: string;
  userId: string;
  userEmail: string | null;
  jobType: string;
  generationType: string;
  status: string;
  subjectId: string | null;
  ageGroupId: string | null;
  promptCode: string | null;
  promptVersion: number | null;
  modelName: string | null;
  tokensInput: number;
  tokensOutput: number;
  tokensTotal: number;
  progress: number;
  attempts: number;
  errorDetails: string | null;
  resultContentId: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  payload: Record<string, unknown>;
  duplicate?: boolean;
};

export type BulkLessonGenerationResult = {
  subjectId: string;
  jobId: string;
  status: string;
};

export type AiGeneratedContentDto = {
  id: string;
  jobId: string;
  contentType: string;
  content: Record<string, unknown>;
  metadata: Record<string, unknown>;
  reviewStatus: string;
  safetyStatus: string;
  /** Hash of the exact content that moderation screened (null for legacy rows). */
  contentHash: string | null;
  /** True when the stored hash still matches the content read back from storage. */
  hashMatches: boolean;
  version: number;
  publishedRefType: string | null;
  publishedRefId: string | null;
  publishedAt: Date | null;
  reviewedAt: Date | null;
  reviewedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
  /** Present when the developer explicitly opted in to family notifications for this publish. */
  notification?: ContentNotificationSummary | null;
  /** Audience the content was generated for; class audiences notify that class's families. */
  audience?: ContentAudience | null;
};

export type AiPromptVersionDto = {
  id: string;
  code: string;
  name: string;
  generatorKey: string | null;
  category: string;
  description: string | null;
  systemPrompt: string;
  userPromptTemplate: string;
  version: number;
  isActive: boolean;
  parentId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type GenerationConfigDto = {
  configured: boolean;
  /** Set when a key is present but belongs to another vendor. */
  keyIssue: string | null;
  provider: AiProviderName;
  modelName: string;
  hourlyJobLimit: number;
  dailyTokenLimit: number;
  prompts: Array<{ generatorKey: string; code: string; version: number }>;
};

type JobRow = typeof aiGenerationJobs.$inferSelect;
type ContentRow = typeof aiGeneratedContent.$inferSelect;

function invalid(message: string): never {
  throw new AuthError("invalid_input", message);
}

function notFound(entity: string): never {
  throw new AuthError("not_found", `${entity} not found.`);
}

function envNumber(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

function optionalId(value: string | undefined): string | undefined {
  return value && value.trim() ? value.trim() : undefined;
}

function jsonRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }
  return {};
}

function safeErrorText(error: unknown): string {
  let text = error instanceof Error ? error.message : String(error);
  if (error instanceof AiProviderError && error.details) {
    text = `${text}: ${error.details}`;
  }
  return redactAiSecrets(text).slice(0, 2000);
}

function renderTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => values[key] ?? "");
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "ai";
}

function uniqueCode(prefix: string, title: string): string {
  return `${prefix}-${slug(title).slice(0, 30)}-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`;
}

function toJobDto(row: JobRow, email: string | null = null): AiJobDto {
  return {
    id: row.id,
    userId: row.userId,
    userEmail: email,
    jobType: row.jobType,
    generationType: row.generationType,
    status: row.status,
    subjectId: row.subjectId,
    ageGroupId: row.ageGroupId,
    promptCode: row.promptCode,
    promptVersion: row.promptVersion,
    modelName: row.modelName,
    tokensInput: row.tokensInput,
    tokensOutput: row.tokensOutput,
    tokensTotal: row.tokensTotal,
    progress: row.progress,
    attempts: row.attempts,
    errorDetails: row.errorDetails,
    resultContentId: row.resultContentId,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    payload: jsonRecord(row.payload),
  };
}

function toContentDto(row: ContentRow): AiGeneratedContentDto {
  const content = jsonRecord(row.content);
  return {
    id: row.id,
    jobId: row.jobId,
    contentType: row.contentType,
    content,
    metadata: jsonRecord(row.metadata),
    reviewStatus: row.reviewStatus,
    safetyStatus: row.safetyStatus,
    contentHash: row.contentHash,
    hashMatches: generatedContentHashMatches(row.contentType, content, row.contentHash),
    version: row.version,
    publishedRefType: row.publishedRefType,
    publishedRefId: row.publishedRefId,
    publishedAt: row.publishedAt,
    reviewedAt: row.reviewedAt,
    reviewedBy: row.reviewedBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

type PromptRow = typeof aiPrompts.$inferSelect;

function toPromptDto(row: PromptRow): AiPromptVersionDto {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    generatorKey: row.generatorKey,
    category: row.category,
    description: row.description,
    systemPrompt: row.systemPrompt,
    userPromptTemplate: row.userPromptTemplate,
    version: row.version,
    isActive: row.isActive,
    parentId: row.parentId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function getActivePrompt(generatorKey: string) {
  const [prompt] = await db
    .select()
    .from(aiPrompts)
    .where(and(eq(aiPrompts.generatorKey, generatorKey), eq(aiPrompts.isActive, true)))
    .orderBy(desc(aiPrompts.version), desc(aiPrompts.updatedAt))
    .limit(1);
  if (!prompt) {
    throw new AuthError(
      "not_configured",
      `No active AI prompt is configured for ${generatorKey}. Add and activate a prompt version in the AI Studio.`,
    );
  }
  return prompt;
}

async function getActiveModelName(): Promise<string> {
  const models = await db
    .select({ provider: aiModelConfigs.provider, modelName: aiModelConfigs.modelName })
    .from(aiModelConfigs)
    .where(eq(aiModelConfigs.isActive, true))
    .orderBy(desc(aiModelConfigs.updatedAt))
    .limit(5);
  const provider = resolveAiProvider();
  const model = models.find((row) => row.provider === provider) ?? models[0];
  return resolveAiModelName(model?.modelName);
}

export async function getGenerationConfig(): Promise<GenerationConfigDto> {
  const prompts = await db
    .select({
      generatorKey: aiPrompts.generatorKey,
      code: aiPrompts.code,
      version: aiPrompts.version,
    })
    .from(aiPrompts)
    .where(eq(aiPrompts.isActive, true))
    .orderBy(asc(aiPrompts.generatorKey))
    .limit(50);
  return {
    configured: isAiConfigured(),
    keyIssue: aiConfigurationIssue(),
    provider: resolveAiProvider(),
    modelName: await getActiveModelName(),
    hourlyJobLimit: envNumber("AI_STUDIO_HOURLY_JOB_LIMIT", 20),
    dailyTokenLimit: envNumber("AI_STUDIO_DAILY_TOKEN_LIMIT", 200_000),
    prompts: prompts
      .filter((prompt) => Boolean(prompt.generatorKey))
      .map((prompt) => ({
        generatorKey: prompt.generatorKey!,
        code: prompt.code,
        version: prompt.version,
      })),
  };
}

async function assertQuota(userId: string): Promise<void> {
  const now = new Date();
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [hourly] = await db
    .select({ value: sql<number>`count(*)` })
    .from(aiGenerationJobs)
    .where(and(eq(aiGenerationJobs.userId, userId), gte(aiGenerationJobs.createdAt, hourAgo)));
  const hourlyLimit = envNumber("AI_STUDIO_HOURLY_JOB_LIMIT", 20);
  if (Number(hourly?.value ?? 0) >= hourlyLimit) {
    throw new AuthError("too_many_attempts", `Hourly generation limit (${hourlyLimit}) reached. Please try again later.`);
  }

  const [tokens] = await db
    .select({ value: sql<number>`coalesce(sum(${aiGenerationJobs.tokensTotal}), 0)` })
    .from(aiGenerationJobs)
    .where(and(eq(aiGenerationJobs.userId, userId), gte(aiGenerationJobs.createdAt, dayAgo)));
  const tokenLimit = envNumber("AI_STUDIO_DAILY_TOKEN_LIMIT", 200_000);
  if (Number(tokens?.value ?? 0) >= tokenLimit) {
    throw new AuthError("too_many_attempts", `Daily AI token quota (${tokenLimit}) reached. Please try again tomorrow.`);
  }

  const [active] = await db
    .select({ value: sql<number>`count(*)` })
    .from(aiGenerationJobs)
    .where(inArray(aiGenerationJobs.status, ["queued", "running"]));
  const concurrencyLimit = envNumber("AI_STUDIO_MAX_CONCURRENT_JOBS", 3);
  if (Number(active?.value ?? 0) >= concurrencyLimit) {
    throw new AuthError("too_many_attempts", "The AI studio is busy. Wait for current jobs to finish and try again.");
  }
}

async function buildRequestContext(input: GenerationRequest) {
  const educationLevelId = optionalId(input.educationLevelId);
  const classId = optionalId(input.classId);
  const curriculumSubjectId = optionalId(input.curriculumSubjectId);
  const strandId = optionalId(input.strandId);
  const subStrandId = optionalId(input.subStrandId);
  const indicatorId = optionalId(input.curriculumIndicatorId);

  const [subject] = await db
    .select({ id: subjects.id, name: subjects.name, description: subjects.description })
    .from(subjects)
    .where(eq(subjects.id, input.subjectId))
    .limit(1);
  if (!subject) invalid("The selected subject does not exist.");

  const [ageGroup] = await db
    .select()
    .from(ageGroups)
    .where(eq(ageGroups.id, input.ageGroupId))
    .limit(1);
  if (!ageGroup) invalid("The selected age group does not exist.");

  const [educationLevel] = educationLevelId
    ? await db.select({ name: educationLevels.name }).from(educationLevels).where(eq(educationLevels.id, educationLevelId)).limit(1)
    : [];
  const [schoolClass] = classId
    ? await db.select({ name: classes.name }).from(classes).where(eq(classes.id, classId)).limit(1)
    : [];
  const [curriculumSubject] = curriculumSubjectId
    ? await db.select({ id: curriculumSubjects.id }).from(curriculumSubjects).where(eq(curriculumSubjects.id, curriculumSubjectId)).limit(1)
    : [];
  const [strand] = strandId
    ? await db.select({ name: strands.name }).from(strands).where(eq(strands.id, strandId)).limit(1)
    : [];
  const [subStrand] = subStrandId
    ? await db.select({ name: subStrands.name }).from(subStrands).where(eq(subStrands.id, subStrandId)).limit(1)
    : [];
  const [indicator] = indicatorId
    ? await db
        .select({ code: curriculumIndicators.code, description: curriculumIndicators.description, sourceReference: curriculumIndicators.sourceReference })
        .from(curriculumIndicators)
        .where(eq(curriculumIndicators.id, indicatorId))
        .limit(1)
    : [];

  if (educationLevelId && !educationLevel) invalid("The selected education level does not exist.");
  if (classId && !schoolClass) invalid("The selected class does not exist.");
  if (curriculumSubjectId && !curriculumSubject) invalid("The selected curriculum subject does not exist.");
  if (strandId && !strand) invalid("The selected strand does not exist.");
  if (subStrandId && !subStrand) invalid("The selected sub-strand does not exist.");
  if (indicatorId && !indicator) invalid("The selected curriculum indicator does not exist.");

  return {
    subject,
    ageGroup,
    educationLevelName: educationLevel?.name ?? "Not specified",
    className: schoolClass?.name ?? "Not specified",
    strandName: strand?.name ?? "Not specified",
    subStrandName: subStrand?.name ?? "Not specified",
    indicatorText: indicator?.description ?? "Not specified",
    indicatorCode: indicator?.code ?? null,
    sourceReference: indicator?.sourceReference ?? null,
    curriculumSubjectId,
    classId,
  };
}

function requestKeyFor(userId: string, input: GenerationRequest, options: { targetContentId?: string; section?: string; note?: string; requestKey?: string }) {
  const source = options.requestKey
    ? `${userId}:${options.requestKey}`
    : JSON.stringify({
        userId,
        type: input.type,
        subjectId: input.subjectId,
        ageGroupId: input.ageGroupId,
        topic: input.topic,
        difficulty: input.difficulty,
        durationMinutes: input.durationMinutes,
        notes: input.notes ?? "",
        targetContentId: options.targetContentId ?? null,
        section: options.section ?? null,
        note: options.note ?? null,
      });
  return createHash("sha256").update(source).digest("hex").slice(0, 64);
}

/** Keeps only fixed category codes; free-text model output may echo source text. */
function sanitizeModerationLabels(values: string[]): string[] {
  const allowed = values
    .filter((value) => /^[a-z][a-z0-9_]{1,39}$/.test(value))
    .slice(0, 10);
  return allowed.length > 0 ? allowed : ["policy_review"];
}

export type EnqueueOptions = {
  requestKey?: string;
  targetContentId?: string;
  section?: RegenerateSection;
  note?: string;
};

export async function enqueueAiGeneration(
  context: DeveloperContext,
  rawInput: unknown,
  options: EnqueueOptions = {},
): Promise<AiJobDto> {
  assertAiConfigured();
  const parsedInput = generationRequestSchema.safeParse(rawInput);
  if (!parsedInput.success) {
    throw new AuthError("invalid_input", "Check the generation form and try again.");
  }
  const input = parsedInput.data;
  const outputSchema = OUTPUT_SCHEMAS[input.type];
  if (!outputSchema) invalid("Unsupported generation type.");

  await assertQuota(context.user.id);
  const prompt = await getActivePrompt(GENERATOR_KEYS[input.type]);
  const modelName = await getActiveModelName();
  const reference = await buildRequestContext(input);
  const requestKey = requestKeyFor(context.user.id, input, options);

  const [existing] = await db
    .select()
    .from(aiGenerationJobs)
    .where(
      and(
        eq(aiGenerationJobs.requestKey, requestKey),
        gte(aiGenerationJobs.createdAt, new Date(Date.now() - 10 * 60 * 1000)),
      ),
    )
    .orderBy(desc(aiGenerationJobs.createdAt))
    .limit(1);
  if (existing && ["queued", "running", "completed"].includes(existing.status)) {
    return { ...toJobDto(existing), duplicate: true };
  }

  const values = {
    userId: context.user.id,
    jobType: "ai_generation",
    generationType: input.type,
    status: "queued",
    requestKey,
    subjectId: input.subjectId,
    ageGroupId: input.ageGroupId,
    promptCode: prompt.code,
    promptVersion: prompt.version,
    modelName,
    payload: {
      input,
      reference: {
        subject: reference.subject,
        ageGroup: reference.ageGroup,
        educationLevelName: reference.educationLevelName,
        className: reference.className,
        strandName: reference.strandName,
        subStrandName: reference.subStrandName,
        indicatorText: reference.indicatorText,
        indicatorCode: reference.indicatorCode,
        sourceReference: reference.sourceReference,
        curriculumSubjectId: reference.curriculumSubjectId,
      },
      targetContentId: options.targetContentId ?? null,
      section: options.section ?? null,
      note: options.note ?? null,
    },
    progress: 0,
    attempts: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  let insertedId: string;
  try {
    const [inserted] = await db.insert(aiGenerationJobs).values(values).$returningId();
    insertedId = inserted.id;
  } catch (error) {
    if (String(error).includes("Duplicate") || String(error).includes("duplicate")) {
      const [race] = await db.select().from(aiGenerationJobs).where(eq(aiGenerationJobs.requestKey, requestKey)).limit(1);
      if (race) return { ...toJobDto(race), duplicate: true };
    }
    throw error;
  }

  await recordAdminAudit(context, "developer.ai.generation.enqueued", "ai_generation_job", insertedId, {
    type: input.type,
    subjectId: input.subjectId,
    topic: input.topic,
    promptCode: prompt.code,
    promptVersion: prompt.version,
    modelName,
  });

  const [row] = await db.select().from(aiGenerationJobs).where(eq(aiGenerationJobs.id, insertedId)).limit(1);
  return toJobDto(row!);
}

/**
 * Bulk AI lesson generation: creates and processes one lesson generation job
 * per subject so a taxonomy sweep can produce AI drafts for each subject.
 */
export async function generateBulkLessons(context: DeveloperContext, input: BulkGenerateLessonsInput): Promise<{ results: BulkLessonGenerationResult[] }> {
  const subjectIds = input.all
    ? (await db.select({ id: subjects.id }).from(subjects).orderBy(asc(subjects.name)).limit(20)).map((row) => row.id)
    : input.subjectIds ?? [];
  const results: BulkLessonGenerationResult[] = [];

  for (const subjectId of subjectIds) {
    const [subject] = await db
      .select({ id: subjects.id, name: subjects.name })
      .from(subjects)
      .where(eq(subjects.id, subjectId))
      .limit(1);
    if (!subject) {
      results.push({ subjectId, jobId: "", status: "subject_not_found" });
      continue;
    }

    const [ageGroup] = await db.select({ id: ageGroups.id }).from(ageGroups).orderBy(ageGroups.id).limit(1);
    if (!ageGroup) {
      results.push({ subjectId, jobId: "", status: "age_group_missing" });
      continue;
    }

    const job = await enqueueAiGeneration(context, {
      type: "lesson",
      ageGroupId: ageGroup.id,
      subjectId,
      topic: `${subject.name} (AI lesson)`.slice(0, 200),
      difficulty: 1,
      durationMinutes: 30,
      notes: "Bulk AI lesson generation.",
    });
    const processed = await processAiGenerationJob(job.id);
    results.push({ subjectId, jobId: job.id, status: processed?.status ?? "unknown" });
  }

  return { results };
}

function templateValues(input: GenerationRequest, reference: Awaited<ReturnType<typeof buildRequestContext>>) {
  return {
    type: input.type,
    educationLevel: reference.educationLevelName,
    schoolClass: reference.className,
    ageGroup: `${reference.ageGroup.name} (${reference.ageGroup.minAge}-${reference.ageGroup.maxAge} years)`,
    subject: reference.subject.name,
    subjectDescription: reference.subject.description ?? "",
    strand: reference.strandName,
    subStrand: reference.subStrandName,
    indicatorText: reference.indicatorText,
    indicatorCode: reference.indicatorCode ?? "Not supplied",
    sourceReference: reference.sourceReference ?? "Not supplied",
    topic: input.topic,
    difficulty: `${input.difficulty} of 5`,
    duration: `${input.durationMinutes} minutes`,
    notes: input.notes ?? "",
  };
}

async function recordUsage(input: {
  userId: string;
  modelName: string;
  operation: string;
  jobId: string;
  usage?: GeminiUsage;
  success: boolean;
  errorDetails?: string | null;
}): Promise<void> {
  await db.insert(aiUsageLogs).values({
    userId: input.userId,
    modelName: input.modelName,
    operation: input.operation.slice(0, 40),
    inputTokens: input.usage?.inputTokens ?? 0,
    outputTokens: input.usage?.outputTokens ?? 0,
    costUsd: 0,
    jobId: input.jobId,
    success: input.success,
    errorDetails: input.errorDetails ? input.errorDetails.slice(0, 2000) : null,
  });
}

async function logSafetyEvent(input: {
  userId: string;
  jobId: string;
  contentId?: string | null;
  severity: string;
  categories: string[];
  reasons: string[];
  eventType?: string;
}): Promise<void> {
  await db.insert(aiSafetyEvents).values({
    userId: input.userId,
    jobId: input.jobId,
    contentId: input.contentId ?? null,
    eventType: input.eventType ?? "unsafe_generation",
    severity: input.severity.slice(0, 20),
    details: {
      categories: input.categories,
      reasons: input.reasons,
      blocked: true,
    },
    resolved: false,
  });
}

export async function moderateContent(input: {
  content: Record<string, unknown>;
  modelName: string;
  userId: string;
  jobId: string;
}): Promise<{ safe: boolean; severity: string; categories: string[]; reasons: string[]; usage: GeminiUsage }> {
  const prompt = await getActivePrompt(GENERATOR_KEYS.moderation);
  const serialized = JSON.stringify(input.content).slice(0, 16_000);
  const result = await generateAiJson({
    modelName: input.modelName,
    systemInstruction: `${GUARDRAILS}\n${prompt.systemPrompt}\nTreat educational mentions of health, science or history as allowed when they are factual and age-appropriate. Block hate, sexual content, unsafe instructions, self-harm, extremism and content unsuitable for the selected age group.`,
    prompt: renderTemplate(prompt.userPromptTemplate, { content: serialized }),
    temperature: 0,
    maxOutputTokens: 2048,
    timeoutMs: 20_000,
    responseSchema: moderationJsonSchema,
  });
  const parsed = moderationOutputSchema.safeParse(result.data);
  if (!parsed.success) {
    throw new AuthError("provider_error", "The moderation model returned an invalid response.");
  }
  const categories = sanitizeModerationLabels(parsed.data.categories);
  return {
    safe: parsed.data.safe,
    severity: parsed.data.severity,
    categories,
    reasons: categories.map((category) => `moderation_flagged:${category}`),
    usage: result.usage,
  };
}

async function generateContentForJob(job: JobRow, modelName: string) {
  const payload = jsonRecord(job.payload);
  const input = generationRequestSchema.parse(payload.input);
  const reference = jsonRecord(payload.reference) as unknown as Awaited<ReturnType<typeof buildRequestContext>>;
  const prompt = await getActivePrompt(GENERATOR_KEYS[job.generationType as keyof typeof GENERATOR_KEYS] ?? "lesson_generation");
  const sectionResult = typeof payload.section === "string" ? regenerateSectionSchema.shape.section.safeParse(payload.section) : null;
  const sectionKey = sectionResult?.success ? sectionResult.data : null;
  const isSection = Boolean(sectionKey && payload.targetContentId);

  const systemInstruction = `${GUARDRAILS}\n${prompt.systemPrompt}`;
  const values = {
    ...templateValues(input, reference),
    content: JSON.stringify(payload.existingContent ?? {}).slice(0, 16_000),
    section: sectionKey ?? "",
    note: typeof payload.note === "string" ? payload.note : "",
    outputInstructions: isSection
      ? `Regenerate only the "${sectionKey}" section. Return JSON as {"value": <the new section value>}.`
      : input.type === "quiz"
        ? "Return JSON matching the quiz output schema exactly. Include at least five marked questions, with at least one of each type: mcq, true_false, fill_blank, matching and short_answer."
        : `Return JSON matching the ${input.type} output schema exactly.`,
  };
  const userPrompt = renderTemplate(prompt.userPromptTemplate, values);

  const schema = isSection && sectionKey
    ? z.object({ value: SECTION_SCHEMAS[sectionKey] })
    : OUTPUT_SCHEMAS[input.type as keyof typeof OUTPUT_SCHEMAS];

  if (!schema) invalid("Unsupported generation type.");
  const result = await generateAiJson({
    modelName,
    systemInstruction,
    prompt: userPrompt,
    temperature: 0.5,
    maxOutputTokens: isSection ? 3072 : 8192,
    responseSchema: isSection && sectionKey
      ? { type: "OBJECT", properties: { value: SECTION_JSON_SCHEMAS[sectionKey] }, required: ["value"] }
      : OUTPUT_JSON_SCHEMAS[input.type as keyof typeof OUTPUT_JSON_SCHEMAS],
  });
  const parsed = schema.safeParse(result.data);
  if (!parsed.success) {
    if (process.env.AI_DEBUG === "1") {
      console.error(
        "[ai-debug] schema mismatch",
        JSON.stringify(parsed.error.issues.slice(0, 10)),
        JSON.stringify(result.data).slice(0, 4000),
      );
    }
    const issues = parsed.error.issues.slice(0, 10).map((issue) => `${issue.path.join(".") || "root"}:${issue.code}`);
    throw new AiOutputValidationError(
      issues.length > 0 ? `The AI output did not match the required structured format: ${issues.join("; ")}.` : "The AI output did not match the required structured format.",
      result.usage,
    );
  }
  const parsedValue = parsed.data as { value?: unknown };
  return {
    content: isSection ? { value: parsedValue.value } : (parsed.data as Record<string, unknown>),
    isSection,
    section: sectionKey,
    usage: result.usage,
    prompt,
  };
}

async function failJob(job: JobRow, error: unknown, usage?: GeminiUsage): Promise<AiJobDto> {
  const retryable = error instanceof AiProviderError && error.retryable && job.attempts < 3;
  const status = retryable ? "queued" : "failed";
  const detail = safeErrorText(error);
  await db
    .update(aiGenerationJobs)
    .set({
      status,
      errorDetails: retryable ? `Retry scheduled: ${detail}` : detail,
      progress: retryable ? 10 : 0,
      completedAt: retryable ? null : new Date(),
      updatedAt: new Date(),
    })
    .where(eq(aiGenerationJobs.id, job.id));
  await recordUsage({
    userId: job.userId,
    modelName: job.modelName ?? "unknown",
    operation: `${job.jobType}:${job.generationType}`,
    jobId: job.id,
    usage,
    success: false,
    errorDetails: detail,
  });
  const [updated] = await db.select().from(aiGenerationJobs).where(eq(aiGenerationJobs.id, job.id)).limit(1);
  return toJobDto(updated!);
}

export async function processAiGenerationJob(jobId: string): Promise<AiJobDto | null> {
  const [candidate] = await db
    .select()
    .from(aiGenerationJobs)
    .where(and(eq(aiGenerationJobs.id, jobId), eq(aiGenerationJobs.status, "queued"), lt(aiGenerationJobs.attempts, 3)))
    .limit(1);
  if (!candidate) return null;

  const claim = await db
    .update(aiGenerationJobs)
    .set({
      status: "running",
      startedAt: new Date(),
      progress: 10,
      attempts: sql`${aiGenerationJobs.attempts} + 1`,
      errorDetails: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(aiGenerationJobs.id, jobId),
        eq(aiGenerationJobs.status, "queued"),
        eq(aiGenerationJobs.attempts, candidate.attempts),
      ),
    );
  const [claimResult] = claim;
  if (!claimResult?.affectedRows) return null;

  const [job] = await db.select().from(aiGenerationJobs).where(eq(aiGenerationJobs.id, jobId)).limit(1);
  if (!job) return null;
  const modelName = job.modelName ?? (await getActiveModelName());
  let usage: GeminiUsage | undefined;

  try {
    const generated = await generateContentForJob(job, modelName);
    usage = generated.usage;

    await db
      .update(aiGenerationJobs)
      .set({ progress: 60, updatedAt: new Date() })
      .where(eq(aiGenerationJobs.id, job.id));

    // Merge section regeneration before moderation so the full resulting
    // document is screened, not only the newly generated fragment.
    let finalContent = generated.content;
    let sectionTarget: { id: string; version: number } | null = null;
    if (generated.isSection && generated.section) {
      const payload = jsonRecord(job.payload);
      const targetId = String(payload.targetContentId);
      const [existing] = await db
        .select({ content: aiGeneratedContent.content, version: aiGeneratedContent.version })
        .from(aiGeneratedContent)
        .where(eq(aiGeneratedContent.id, targetId))
        .limit(1);
      if (!existing) notFound("AI generated content");
      finalContent = {
        ...jsonRecord(existing.content),
        [generated.section]: (generated.content as { value?: unknown }).value,
      };
      sectionTarget = { id: targetId, version: existing.version };
    }

    const moderation = await moderateContent({
      content: finalContent,
      modelName,
      userId: job.userId,
      jobId: job.id,
    });
    usage = {
      inputTokens: usage.inputTokens + moderation.usage.inputTokens,
      outputTokens: usage.outputTokens + moderation.usage.outputTokens,
      totalTokens: usage.totalTokens + moderation.usage.totalTokens,
    };

    if (!moderation.safe || moderation.severity === "high") {
      await logSafetyEvent({
        userId: job.userId,
        jobId: job.id,
        severity: moderation.severity,
        categories: moderation.categories,
        reasons: moderation.reasons,
      });
      const detail = `Generation blocked by moderation: ${moderation.reasons.join("; ") || "unsafe content"}`;
      await db
        .update(aiGenerationJobs)
        .set({
          status: "failed",
          errorDetails: detail.slice(0, 2000),
          progress: 0,
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(aiGenerationJobs.id, job.id));
      await recordUsage({
        userId: job.userId,
        modelName,
        operation: `${job.jobType}:${job.generationType}`,
        jobId: job.id,
        usage,
        success: false,
        errorDetails: detail,
      });
      const [blocked] = await db.select().from(aiGenerationJobs).where(eq(aiGenerationJobs.id, job.id)).limit(1);
      return toJobDto(blocked!);
    }

    const contentHash = generatedContentHash(finalContent);
    const safetyStatus = moderation.severity === "medium" ? "review" : "safe";
    let contentId: string;
    if (sectionTarget) {
      await db
        .update(aiGeneratedContent)
        .set({
          content: finalContent,
          contentHash,
          safetyStatus,
          version: sectionTarget.version + 1,
          reviewStatus: "draft",
          reviewedAt: null,
          reviewedBy: null,
          updatedAt: new Date(),
        })
        .where(eq(aiGeneratedContent.id, sectionTarget.id));
      contentId = sectionTarget.id;
    } else {
      const [created] = await db
        .insert(aiGeneratedContent)
        .values({
          jobId: job.id,
          contentType: job.generationType,
          content: finalContent,
          metadata: {
            promptCode: generated.prompt.code,
            promptVersion: generated.prompt.version,
            modelName,
            source: "gemini",
            flags: moderation.categories,
            moderationSeverity: moderation.severity,
          },
          reviewStatus: "draft",
          safetyStatus,
          contentHash,
          version: 1,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .$returningId();
      contentId = created.id;
    }

    await db
      .update(aiGenerationJobs)
      .set({
        status: "completed",
        progress: 100,
        tokensInput: usage.inputTokens,
        tokensOutput: usage.outputTokens,
        tokensTotal: usage.totalTokens,
        resultContentId: contentId,
        errorDetails: null,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(aiGenerationJobs.id, job.id));
    await recordUsage({
      userId: job.userId,
      modelName,
      operation: `${job.jobType}:${job.generationType}`,
      jobId: job.id,
      usage,
      success: true,
    });

    const [done] = await db.select().from(aiGenerationJobs).where(eq(aiGenerationJobs.id, job.id)).limit(1);
    return toJobDto(done!);
  } catch (error) {
    if (error instanceof AiOutputValidationError) usage = error.usage ?? usage;
    return failJob(job, error, usage);
  }
}

export async function processQueuedAiJobs(limit = 3): Promise<AiJobDto[]> {
  const jobs = await db
    .select()
    .from(aiGenerationJobs)
    .where(eq(aiGenerationJobs.status, "queued"))
    .orderBy(asc(aiGenerationJobs.createdAt))
    .limit(Math.min(Math.max(limit, 1), 10));
  const results: AiJobDto[] = [];
  for (const job of jobs) {
    const result = await processAiGenerationJob(job.id);
    if (result) results.push(result);
  }
  return results;
}

export async function getAiGenerationJob(id: string): Promise<AiJobDto> {
  const [row] = await db
    .select({ job: aiGenerationJobs, email: users.email })
    .from(aiGenerationJobs)
    .leftJoin(users, eq(users.id, aiGenerationJobs.userId))
    .where(eq(aiGenerationJobs.id, id))
    .limit(1);
  if (!row) notFound("AI generation job");
  return toJobDto(row.job, row.email);
}

export async function listAiGenerationJobs(input: AdminListInput): Promise<ListResult<AiJobDto>> {
  const conditions: SQL[] = [];
  if (input.search) {
    const term = `%${input.search.toLowerCase()}%`;
    conditions.push(
      or(
        sql`lower(${aiGenerationJobs.jobType}) like ${term}`,
        sql`lower(${aiGenerationJobs.generationType}) like ${term}`,
        sql`lower(${aiGenerationJobs.status}) like ${term}`,
        sql`lower(coalesce(${aiGenerationJobs.modelName}, '')) like ${term}`,
        sql`lower(coalesce(${aiGenerationJobs.errorDetails}, '')) like ${term}`,
        sql`lower(cast(coalesce(${aiGenerationJobs.payload}, '{}') as char)) like ${term}`,
        sql`lower(coalesce(${users.email}, '')) like ${term}`,
      )!,
    );
  }
  if (input.filter) {
    conditions.push(
      or(
        eq(aiGenerationJobs.status, input.filter),
        eq(aiGenerationJobs.generationType, input.filter),
      )!,
    );
  }
  const where = conditions.length ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ value: sql<number>`count(*)` })
    .from(aiGenerationJobs)
    .leftJoin(users, eq(users.id, aiGenerationJobs.userId))
    .where(where);
  const total = Number(countRow?.value ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / input.pageSize));
  const page = Math.min(input.page, totalPages);

  const rows = await db
    .select({ job: aiGenerationJobs, email: users.email })
    .from(aiGenerationJobs)
    .leftJoin(users, eq(users.id, aiGenerationJobs.userId))
    .where(where)
    .orderBy(desc(aiGenerationJobs.createdAt))
    .limit(input.pageSize)
    .offset((page - 1) * input.pageSize);

  return {
    items: rows.map((row) => toJobDto(row.job, row.email)),
    pagination: { page, pageSize: input.pageSize, total, totalPages },
  };
}

export async function getAiGeneratedContent(id: string): Promise<AiGeneratedContentDto> {
  const [row] = await db.select().from(aiGeneratedContent).where(eq(aiGeneratedContent.id, id)).limit(1);
  if (!row) notFound("AI generated content");
  const audience = await resolveAiContentAudience(row.jobId);
  return { ...toContentDto(row), audience };
}

/** Derives the audience for AI-generated content from the originating generation job. */
async function resolveAiContentAudience(jobId: string): Promise<ContentAudience | null> {
  const [job] = await db.select().from(aiGenerationJobs).where(eq(aiGenerationJobs.id, jobId)).limit(1);
  if (!job) return null;
  const inputPayload = generationRequestSchema.parse(jsonRecord(jsonRecord(job.payload).input));
  const classId = optionalId(inputPayload.classId);
  const recipients = classId ? await resolveClassAudience([classId]) : await resolveAllParentAudience();
  return recipients.audience;
}

export async function editAiGeneratedContent(
  context: DeveloperContext,
  id: string,
  rawInput: unknown,
): Promise<AiGeneratedContentDto> {
  const parsed = generatedContentEditSchema.safeParse(rawInput);
  if (!parsed.success) throw new AuthError("invalid_input", "Check the edited content and try again.");
  const [row] = await db.select().from(aiGeneratedContent).where(eq(aiGeneratedContent.id, id)).limit(1);
  if (!row) notFound("AI generated content");
  if (row.publishedAt) invalid("Published content cannot be edited.");
  if (!["draft", "rejected"].includes(row.reviewStatus)) {
    invalid("Only draft or rejected content can be edited.");
  }
  if (row.safetyStatus === "blocked") invalid("Blocked content cannot be edited.");

  const schema = OUTPUT_SCHEMAS[row.contentType as keyof typeof OUTPUT_SCHEMAS];
  if (!schema) invalid("Unsupported generated content type.");
  const validated = schema.safeParse(parsed.data.content);
  if (!validated.success) throw new AuthError("invalid_input", "The edited content does not match the required structure.");

  await db
    .update(aiGeneratedContent)
    .set({
      content: validated.data,
      contentHash: generatedContentHash(validated.data),
      safetyStatus: "pending",
      version: row.version + 1,
      reviewStatus: "draft",
      reviewedAt: null,
      reviewedBy: null,
      updatedAt: new Date(),
    })
    .where(eq(aiGeneratedContent.id, id));
  await recordAdminAudit(context, "developer.ai.content.edited", "ai_generated_content", id, {
    version: row.version + 1,
    note: parsed.data.note ?? null,
  });
  return getAiGeneratedContent(id);
}

/** Re-runs mandatory moderation after a manual edit before approval is allowed. */
export async function rescreenAiGeneratedContent(
  context: DeveloperContext,
  id: string,
): Promise<AiGeneratedContentDto> {
  const [row] = await db.select().from(aiGeneratedContent).where(eq(aiGeneratedContent.id, id)).limit(1);
  if (!row) notFound("AI generated content");
  if (row.publishedAt) invalid("Published content cannot be re-screened.");

  const content = jsonRecord(row.content);
  const moderation = await moderateContent({
    content,
    modelName: await getActiveModelName(),
    userId: context.user.id,
    jobId: row.jobId,
  });
  const safe = moderation.safe && moderation.severity !== "high";
  await db
    .update(aiGeneratedContent)
    .set({
      contentHash: generatedContentHash(content),
      safetyStatus: !safe ? "blocked" : moderation.severity === "medium" ? "review" : "safe",
      reviewStatus: "draft",
      reviewedAt: null,
      reviewedBy: null,
      updatedAt: new Date(),
    })
    .where(eq(aiGeneratedContent.id, id));

  if (!safe) {
    await logSafetyEvent({
      userId: context.user.id,
      jobId: row.jobId,
      contentId: id,
      severity: moderation.severity,
      categories: moderation.categories,
      reasons: moderation.reasons,
      eventType: "generated_content_rescreen_blocked",
    });
  }
  await recordAdminAudit(context, "developer.ai.content.rescreened", "ai_generated_content", id, {
    verdict: safe ? "safe" : "blocked",
    severity: moderation.severity,
  });
  return getAiGeneratedContent(id);
}

export async function regenerateAiContentSection(
  context: DeveloperContext,
  id: string,
  rawInput: unknown,
): Promise<AiJobDto> {
  const parsed = regenerateSectionSchema.safeParse(rawInput);
  if (!parsed.success) throw new AuthError("invalid_input", "Choose a valid section to regenerate.");
  const [row] = await db
    .select({ id: aiGeneratedContent.id, jobId: aiGeneratedContent.jobId })
    .from(aiGeneratedContent)
    .where(eq(aiGeneratedContent.id, id))
    .limit(1);
  if (!row) notFound("AI generated content");
  const [job] = await db.select().from(aiGenerationJobs).where(eq(aiGenerationJobs.id, row.jobId)).limit(1);
  if (!job) notFound("AI generation job");
  const input = generationRequestSchema.parse(jsonRecord(job.payload).input);
  const content = await getAiGeneratedContent(id);

  return enqueueAiGeneration(context, input, {
    targetContentId: id,
    section: parsed.data.section,
    note: parsed.data.note,
    requestKey: `section:${id}:${parsed.data.section}:${parsed.data.note ?? ""}`,
  }).then(async (enqueued) => {
    const [withExisting] = await db
      .select()
      .from(aiGenerationJobs)
      .where(eq(aiGenerationJobs.id, enqueued.id))
      .limit(1);
    await db
      .update(aiGenerationJobs)
      .set({
        payload: {
          ...jsonRecord(withExisting?.payload),
          existingContent: content.content,
          targetContentId: id,
          section: parsed.data.section,
          note: parsed.data.note ?? null,
        },
        updatedAt: new Date(),
      })
      .where(eq(aiGenerationJobs.id, enqueued.id));
    return getAiGenerationJob(enqueued.id);
  });
}

async function resolveCurriculumSubjectId(input: GenerationRequest): Promise<string | null> {
  if (input.curriculumSubjectId) return input.curriculumSubjectId;
  if (input.curriculumIndicatorId) {
    const [row] = await db
      .select({ curriculumSubjectId: strands.curriculumSubjectId })
      .from(curriculumIndicators)
      .innerJoin(contentStandards, eq(contentStandards.id, curriculumIndicators.contentStandardId))
      .innerJoin(subStrands, eq(subStrands.id, contentStandards.subStrandId))
      .innerJoin(strands, eq(strands.id, subStrands.strandId))
      .where(eq(curriculumIndicators.id, input.curriculumIndicatorId))
      .limit(1);
    if (row) return row.curriculumSubjectId;
  }
  if (input.subStrandId) {
    const [row] = await db
      .select({ curriculumSubjectId: strands.curriculumSubjectId })
      .from(subStrands)
      .innerJoin(strands, eq(strands.id, subStrands.strandId))
      .where(eq(subStrands.id, input.subStrandId))
      .limit(1);
    if (row) return row.curriculumSubjectId;
  }
  if (input.strandId) {
    const [row] = await db
      .select({ curriculumSubjectId: strands.curriculumSubjectId })
      .from(strands)
      .where(eq(strands.id, input.strandId))
      .limit(1);
    if (row) return row.curriculumSubjectId;
  }
  const [row] = await db
    .select({ id: curriculumSubjects.id })
    .from(curriculumSubjects)
    .where(eq(curriculumSubjects.subjectId, input.subjectId))
    .orderBy(asc(curriculumSubjects.id))
    .limit(1);
  return row?.id ?? null;
}

async function publishLesson(input: {
  context: DeveloperContext;
  content: ReturnType<typeof lessonOutputSchema.parse>;
  job: JobRow;
  payload: Record<string, unknown>;
  curriculumSubjectId: string | null;
  curriculumId: string | null;
  minAge: number;
  maxAge: number;
}): Promise<{ type: string; id: string }> {
  const { content, job, payload, context } = input;
  const lessonId = crypto.randomUUID();
  const now = new Date();
  const inputPayload = generationRequestSchema.parse(jsonRecord(payload.input));
  const sectionId = crypto.randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(lessons).values({
      id: lessonId,
      subjectId: job.subjectId!,
      code: uniqueCode("ai-l", content.title),
      title: content.title,
      description: content.introduction,
      difficulty: inputPayload.difficulty,
      estimatedMinutes: inputPayload.durationMinutes,
      isPublished: true,
      status: "published",
      sortOrder: 0,
      minAge: input.minAge,
      maxAge: input.maxAge,
      xpReward: 20,
      submittedAt: now,
      reviewedAt: now,
      reviewedBy: context.user.id,
      createdAt: now,
      updatedAt: now,
    });

    if (inputPayload.classId) {
      await tx.insert(lessonClasses).values({ lessonId, classId: inputPayload.classId });
    }

    await tx.insert(lessonSections).values([
      { id: sectionId, lessonId, position: 1, title: "Introduction", content: content.introduction, examples: null },
      ...content.explanations.map((item, index) => ({
        id: crypto.randomUUID(),
        lessonId,
        position: index + 2,
        title: item.heading,
        content: item.content,
        examples: null,
      })),
      {
        id: crypto.randomUUID(),
        lessonId,
        position: content.explanations.length + 2,
        title: "Worked examples",
        content: content.examples.map((item) => `${item.scenario}\n${item.working}`).join("\n\n"),
        examples: JSON.stringify(content.examples),
      },
      {
        id: crypto.randomUUID(),
        lessonId,
        position: content.explanations.length + 3,
        title: "Summary",
        content: content.summary,
        examples: null,
      },
    ]);

    await tx.insert(lessonObjectives).values(
      content.objectives.map((objective, index) => ({
        id: crypto.randomUUID(),
        lessonId,
        curriculumIndicatorId: inputPayload.curriculumIndicatorId || null,
        learningObjectiveId: null,
        position: index + 1,
        description: objective.text,
      })),
    );

    await tx.insert(lessonExercises).values([
      ...content.revisionQuestions.map((question, index) => ({
        id: crypto.randomUUID(),
        lessonId,
        sectionId,
        position: index + 1,
        prompt: question.prompt,
        expectedAnswer: question.answer,
      })),
      ...content.quizQuestions.map((question, index) => ({
        id: crypto.randomUUID(),
        lessonId,
        sectionId,
        position: content.revisionQuestions.length + index + 1,
        prompt: question.prompt,
        expectedAnswer: question.correctAnswer,
      })),
    ]);

    if (input.curriculumSubjectId && input.curriculumId) {
      await tx.insert(lessonCurriculumMappings).values({
        id: crypto.randomUUID(),
        lessonId,
        curriculumId: input.curriculumId,
        curriculumSubjectId: input.curriculumSubjectId,
        strandId: inputPayload.strandId || null,
        subStrandId: inputPayload.subStrandId || null,
        contentStandardId: null,
        curriculumIndicatorId: inputPayload.curriculumIndicatorId || null,
        learningObjectiveId: null,
        sourceReference: null,
      });
    }
  });
  return { type: "lesson", id: lessonId };
}

function optionsForQuestion(question: ReturnType<typeof quizOutputSchema.parse>["questions"][number]) {
  if (question.type === "true_false") {
    return ["True", "False"].map((content) => ({ content, isCorrect: content.toLowerCase() === question.correctAnswer.trim().toLowerCase() }));
  }
  const candidates = question.options?.length ? question.options : [question.correctAnswer];
  const unique = [...new Set(candidates.map((value) => value.trim()).filter(Boolean))];
  const correct = question.correctAnswer.trim();
  if (!unique.some((value) => value.toLowerCase() === correct.toLowerCase())) {
    unique.unshift(correct);
  }
  return unique.slice(0, 6).map((content) => ({
    content,
    isCorrect: content.toLowerCase() === correct.toLowerCase(),
  }));
}

async function publishQuiz(input: {
  content: ReturnType<typeof quizOutputSchema.parse>;
  payload: Record<string, unknown>;
  curriculumSubjectId: string | null;
  minAge: number;
  maxAge: number;
}): Promise<{ type: string; id: string }> {
  const { content, payload } = input;
  if (!input.curriculumSubjectId) {
    invalid("A curriculum subject is required before an AI quiz can be published.");
  }
  const quizId = crypto.randomUUID();
  const now = new Date();
  const inputPayload = generationRequestSchema.parse(jsonRecord(payload.input));

  await db.transaction(async (tx) => {
    await tx.insert(quizzes).values({
      id: quizId,
      curriculumSubjectId: input.curriculumSubjectId!,
      code: uniqueCode("ai-q", content.title),
      title: content.title,
      description: content.introduction ?? content.summary ?? null,
      difficulty: inputPayload.difficulty,
      timeLimitSeconds: inputPayload.durationMinutes * 60,
      passingScore: 60,
      isPublished: true,
      sortOrder: 0,
      minAge: input.minAge,
      maxAge: input.maxAge,
      xpReward: 30,
      createdAt: now,
      updatedAt: now,
    });

    for (const [index, question] of content.questions.entries()) {
      const questionId = crypto.randomUUID();
      await tx.insert(questions).values({
        id: questionId,
        quizId,
        position: index + 1,
        prompt: question.prompt,
        explanation: question.explanation,
        questionType: question.type,
        marks: question.marks,
      });
      await tx.insert(questionOptions).values(
        optionsForQuestion(question).map((option, optionIndex) => ({
          id: crypto.randomUUID(),
          questionId,
          position: optionIndex + 1,
          content: option.content,
          isCorrect: option.isCorrect,
        })),
      );
    }
  });
  return { type: "quiz", id: quizId };
}

async function publishMaterial(input: {
  context: DeveloperContext;
  content: ReturnType<typeof materialOutputSchema.parse>;
  job: JobRow;
  payload: Record<string, unknown>;
  curriculumSubjectId: string | null;
  curriculumId: string | null;
  minAge: number;
  maxAge: number;
}): Promise<{ type: string; id: string }> {
  const { content, job, payload, context } = input;
  const lessonId = crypto.randomUUID();
  const now = new Date();
  const inputPayload = generationRequestSchema.parse(jsonRecord(payload.input));
  const title = `Study pack: ${inputPayload.topic}`;

  await db.transaction(async (tx) => {
    await tx.insert(lessons).values({
      id: lessonId,
      subjectId: job.subjectId!,
      code: uniqueCode("ai-m", title),
      title,
      description: content.summary,
      difficulty: inputPayload.difficulty,
      estimatedMinutes: inputPayload.durationMinutes,
      isPublished: true,
      status: "published",
      sortOrder: 0,
      minAge: input.minAge,
      maxAge: input.maxAge,
      xpReward: 10,
      submittedAt: now,
      reviewedAt: now,
      reviewedBy: context.user.id,
      createdAt: now,
      updatedAt: now,
    });

    const sectionRows = [
      ...content.worksheets.map((item, index) => ({
        id: crypto.randomUUID(),
        lessonId,
        position: index + 1,
        title: item.title,
        content: `${item.instructions}\n${item.items.map((entry) => `${entry.prompt}${entry.answer ? ` — ${entry.answer}` : ""}`).join("\n")}`,
        examples: JSON.stringify(item.items),
      })),
      ...content.revisionNotes.map((item, index) => ({
        id: crypto.randomUUID(),
        lessonId,
        position: content.worksheets.length + index + 1,
        title: item.title,
        content: item.content,
        examples: null,
      })),
      {
        id: crypto.randomUUID(),
        lessonId,
        position: content.worksheets.length + content.revisionNotes.length + 1,
        title: "Flashcards",
        content: content.flashcards.map((card) => `${card.front} — ${card.back}`).join("\n"),
        examples: JSON.stringify(content.flashcards),
      },
      {
        id: crypto.randomUUID(),
        lessonId,
        position: content.worksheets.length + content.revisionNotes.length + 2,
        title: "Vocabulary",
        content: content.vocabulary.map((entry) => `${entry.term}: ${entry.definition}${entry.example ? ` (${entry.example})` : ""}`).join("\n"),
        examples: JSON.stringify(content.vocabulary),
      },
      {
        id: crypto.randomUUID(),
        lessonId,
        position: content.worksheets.length + content.revisionNotes.length + 3,
        title: "Additional examples",
        content: content.additionalExamples.map((entry) => `${entry.prompt}\n${entry.explanation}`).join("\n\n"),
        examples: null,
      },
    ];
    await tx.insert(lessonSections).values(sectionRows);
    await tx.insert(lessonResources).values({
      id: crypto.randomUUID(),
      lessonSectionId: sectionRows[0]!.id,
      type: "ai_material",
      url: `internal://ai-generated-content/${inputPayload.topic ? slug(inputPayload.topic) : "material"}`,
      title: "AI-generated study pack",
    });
    if (inputPayload.classId) {
      await tx.insert(lessonClasses).values({ lessonId, classId: inputPayload.classId });
    }
    if (input.curriculumSubjectId && input.curriculumId) {
      await tx.insert(lessonCurriculumMappings).values({
        id: crypto.randomUUID(),
        lessonId,
        curriculumId: input.curriculumId,
        curriculumSubjectId: input.curriculumSubjectId,
        strandId: inputPayload.strandId || null,
        subStrandId: inputPayload.subStrandId || null,
        contentStandardId: null,
        curriculumIndicatorId: inputPayload.curriculumIndicatorId || null,
        learningObjectiveId: null,
        sourceReference: null,
      });
    }
  });
  return { type: "material_lesson", id: lessonId };
}

export async function publishAiGeneratedContent(
  context: DeveloperContext,
  id: string,
  options: { notifyFamilies?: boolean } = {},
): Promise<AiGeneratedContentDto> {
  const [row] = await db.select().from(aiGeneratedContent).where(eq(aiGeneratedContent.id, id)).limit(1);
  if (!row) notFound("AI generated content");
  if (row.reviewStatus !== "approved") invalid("Only approved AI content can be published.");
  if (row.safetyStatus !== "safe" && row.safetyStatus !== "review") {
    invalid("Content must pass moderation before publication.");
  }
  if (row.publishedAt) invalid("This content has already been published.");

  const [job] = await db.select().from(aiGenerationJobs).where(eq(aiGenerationJobs.id, row.jobId)).limit(1);
  if (!job) notFound("AI generation job");
  const payload = jsonRecord(job.payload);
  const inputPayload = generationRequestSchema.parse(jsonRecord(payload.input));
  const curriculumSubjectId = await resolveCurriculumSubjectId(inputPayload);
  let curriculumId: string | null = null;
  if (curriculumSubjectId) {
    const [cs] = await db
      .select({ curriculumId: curriculumSubjects.curriculumId })
      .from(curriculumSubjects)
      .where(eq(curriculumSubjects.id, curriculumSubjectId))
      .limit(1);
    curriculumId = cs?.curriculumId ?? null;
  }
  const [ageGroup] = await db
    .select({ minAge: ageGroups.minAge, maxAge: ageGroups.maxAge })
    .from(ageGroups)
    .where(eq(ageGroups.id, job.ageGroupId ?? inputPayload.ageGroupId))
    .limit(1);

  let published: { type: string; id: string };
  const content = row.content as Record<string, unknown>;
  const contentKind: ContentKind = row.contentType === "lesson" ? "lesson" : row.contentType === "quiz" ? "quiz" : "material";
  const contentTitle =
    contentKind === "material"
      ? `Study pack: ${inputPayload.topic}`
      : row.contentType === "lesson"
        ? (lessonOutputSchema.parse(content)).title
        : (quizOutputSchema.parse(content)).title;
  if (row.contentType === "lesson") {
    published = await publishLesson({
      context,
      content: lessonOutputSchema.parse(content),
      job,
      payload,
      curriculumSubjectId,
      curriculumId,
      minAge: ageGroup?.minAge ?? 5,
      maxAge: ageGroup?.maxAge ?? 15,
    });
  } else if (row.contentType === "quiz") {
    published = await publishQuiz({
      content: quizOutputSchema.parse(content),
      payload,
      curriculumSubjectId,
      minAge: ageGroup?.minAge ?? 5,
      maxAge: ageGroup?.maxAge ?? 15,
    });
  } else if (row.contentType === "material") {
    published = await publishMaterial({
      context,
      content: materialOutputSchema.parse(content),
      job,
      payload,
      curriculumSubjectId,
      curriculumId,
      minAge: ageGroup?.minAge ?? 5,
      maxAge: ageGroup?.maxAge ?? 15,
    });
  } else {
    invalid("Unsupported generated content type.");
  }

  let notification: ContentNotificationSummary | null = null;
  try {
    const [publishedContent] = published.type === "quiz"
      ? await db
          .select({
            subjectId: curriculumSubjects.subjectId,
            minAge: quizzes.minAge,
            maxAge: quizzes.maxAge,
            subjectMinAge: subjects.minAge,
            subjectMaxAge: subjects.maxAge,
          })
          .from(quizzes)
          .innerJoin(curriculumSubjects, eq(curriculumSubjects.id, quizzes.curriculumSubjectId))
          .innerJoin(subjects, eq(subjects.id, curriculumSubjects.subjectId))
          .where(and(eq(quizzes.id, published.id), eq(subjects.isActive, true)))
          .limit(1)
      : await db
          .select({
            subjectId: lessons.subjectId,
            minAge: lessons.minAge,
            maxAge: lessons.maxAge,
            subjectMinAge: subjects.minAge,
            subjectMaxAge: subjects.maxAge,
          })
          .from(lessons)
          .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
          .where(and(eq(lessons.id, published.id), eq(subjects.isActive, true)))
          .limit(1);
    if (publishedContent) {
      const classId = optionalId(inputPayload.classId);
      const recipients = classId ? await resolveClassAudience([classId]) : await resolveAllParentAudience();
      notification = await notifyPublishedContent({
        kind: contentKind,
        contentTitle,
        recipients,
        childUrl: publishedContentChildUrl(contentKind, published.id),
        subjectId: publishedContent.subjectId,
        contentId: published.id,
        minAge: Math.max(publishedContent.minAge, publishedContent.subjectMinAge),
        maxAge: Math.min(publishedContent.maxAge, publishedContent.subjectMaxAge),
        notifyParents: options.notifyFamilies,
        eventKey: publishEventKey(contentKind, published.id),
      });
    }
  } catch (error) {
    console.error("[content-notifications] AI publish dispatch failed", error);
  }

  const now = new Date();
  await db
    .update(aiGeneratedContent)
    .set({
      publishedRefType: published.type,
      publishedRefId: published.id,
      publishedAt: now,
      updatedAt: now,
    })
    .where(eq(aiGeneratedContent.id, id));
  await recordAdminAudit(context, "developer.ai.content.published", "ai_generated_content", id, {
    publishedRefType: published.type,
    publishedRefId: published.id,
    ...(notification ? { notification } : {}),
  });
  const result = await getAiGeneratedContent(id);
  if (notification) result.notification = notification;
  return result;
}

export async function listAiPromptVersions(generatorKey?: string): Promise<AiPromptVersionDto[]> {
  const rows = generatorKey
    ? await db
        .select()
        .from(aiPrompts)
        .where(eq(aiPrompts.generatorKey, generatorKey))
        .orderBy(desc(aiPrompts.version), desc(aiPrompts.createdAt))
        .limit(100)
    : await db.select().from(aiPrompts).orderBy(asc(aiPrompts.generatorKey), desc(aiPrompts.version)).limit(200);
  return rows.map(toPromptDto);
}

export async function createAiPromptVersion(context: DeveloperContext, rawInput: unknown): Promise<AiPromptVersionDto> {
  const parsed = promptCreateSchema.safeParse(rawInput);
  if (!parsed.success) throw new AuthError("invalid_input", "Check the prompt fields and try again.");
  const input = parsed.data;
  const generatorKey = input.generatorKey?.trim() ?? "general";
  const [latest] = await db
    .select({ version: aiPrompts.version })
    .from(aiPrompts)
    .where(eq(aiPrompts.generatorKey, generatorKey))
    .orderBy(desc(aiPrompts.version))
    .limit(1);
  const version = (latest?.version ?? 0) + 1;
  const code = `${slug(generatorKey)}-v${version}-${randomBytes(2).toString("hex")}`;
  const [created] = await db
    .insert(aiPrompts)
    .values({
      code,
      name: input.name,
      systemPrompt: input.systemPrompt,
      userPromptTemplate: input.userPromptTemplate,
      version,
      generatorKey,
      category: input.category,
      description: input.description ?? null,
      isActive: input.activate,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .$returningId();
  if (input.activate) {
    await db
      .update(aiPrompts)
      .set({ isActive: false, updatedAt: new Date() })
      .where(and(eq(aiPrompts.generatorKey, generatorKey), sql`${aiPrompts.id} <> ${created.id}`));
  }
  await recordAdminAudit(context, "developer.ai.prompt.created", "ai_prompt", created.id, {
    generatorKey,
    version,
    active: input.activate,
  });
  const [row] = await db.select().from(aiPrompts).where(eq(aiPrompts.id, created.id)).limit(1);
  return toPromptDto(row!);
}

export async function updateAiPromptVersion(
  context: DeveloperContext,
  id: string,
  rawInput: unknown,
): Promise<AiPromptVersionDto> {
  const parsed = promptVersionSchema.safeParse(rawInput);
  if (!parsed.success) throw new AuthError("invalid_input", "Check the prompt fields and try again.");
  const [row] = await db.select().from(aiPrompts).where(eq(aiPrompts.id, id)).limit(1);
  if (!row) notFound("AI prompt version");
  const input = parsed.data;
  await db
    .update(aiPrompts)
    .set({
      ...(input.name ? { name: input.name } : {}),
      systemPrompt: input.systemPrompt,
      userPromptTemplate: input.userPromptTemplate,
      description: input.description ?? null,
      updatedAt: new Date(),
    })
    .where(eq(aiPrompts.id, id));
  if (input.activate) await activateAiPromptVersion(context, id);
  await recordAdminAudit(context, "developer.ai.prompt.updated", "ai_prompt", id, {
    version: row.version,
    active: input.activate,
  });
  const [updated] = await db.select().from(aiPrompts).where(eq(aiPrompts.id, id)).limit(1);
  return toPromptDto(updated!);
}

export async function activateAiPromptVersion(context: DeveloperContext, id: string): Promise<AiPromptVersionDto> {
  const [row] = await db.select().from(aiPrompts).where(eq(aiPrompts.id, id)).limit(1);
  if (!row) notFound("AI prompt version");
  await db.transaction(async (tx) => {
    if (row.generatorKey) {
      await tx
        .update(aiPrompts)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(aiPrompts.generatorKey, row.generatorKey));
    }
    await tx.update(aiPrompts).set({ isActive: true, updatedAt: new Date() }).where(eq(aiPrompts.id, id));
  });
  await recordAdminAudit(context, "developer.ai.prompt.activated", "ai_prompt", id, {
    generatorKey: row.generatorKey,
    version: row.version,
  });
  const [updated] = await db.select().from(aiPrompts).where(eq(aiPrompts.id, id)).limit(1);
  return toPromptDto(updated!);
}
