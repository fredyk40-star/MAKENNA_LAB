import { z } from "zod";

import { gameConfigOverridesSchema } from "@/lib/validation/assessment";
import { optionalHttpUrl } from "@/lib/validation/common";

/**
 * Validation schemas for generic developer catalogue CRUD.
 * JSON-like fields are submitted as text by the admin UI and parsed at the
 * service boundary so malformed JSON never reaches storage.
 */
const requiredText = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().max(max).optional();
const number = z.coerce.number().int();
const boolean = z.boolean();
const jsonText = optionalText(20_000);

/**
 * Validates the game config JSON submitted by the developer form. The raw
 * value stays text here; the CRUD transform parses it into an object once the
 * schema has accepted it, so invalid engines or question counts never reach
 * storage.
 */
const gameConfigText = optionalText(20_000).superRefine((value, context) => {
  if (!value) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    context.addIssue({ code: "custom", message: "Enter valid JSON." });
    return;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    context.addIssue({ code: "custom", message: "Expected a JSON object." });
    return;
  }
  const result = gameConfigOverridesSchema.safeParse(parsed);
  if (result.success) return;
  for (const issue of result.error.issues) {
    const path = issue.path.join(".");
    context.addIssue({
      code: "custom",
      message: path ? `${path}: ${issue.message}` : issue.message,
    });
  }
});
const optionalCode = (max: number) =>
  z.union([z.literal(""), z.string().trim().max(max).regex(/^[a-zA-Z0-9._/-]+$/)]).optional();

type ParsedJson = { ok: true; value: unknown } | { ok: false; message: string };

function readJsonText(value: string): ParsedJson {
  try {
    return { ok: true, value: JSON.parse(value) };
  } catch {
    return { ok: false, message: "Enter valid JSON." };
  }
}

function isStringList(value: unknown, minimum: number): value is string[] {
  return (
    Array.isArray(value) &&
    value.length >= minimum &&
    value.every((entry) => typeof entry === "string" && entry.trim().length > 0)
  );
}

/** JSON array of strings used by question choices and sorting buckets. */
const questionListText = optionalText(20_000).superRefine((value, context) => {
  if (!value) return;
  const parsed = readJsonText(value);
  if (!parsed.ok) {
    context.addIssue({ code: "custom", message: parsed.message });
    return;
  }
  if (!isStringList(parsed.value, 2)) {
    context.addIssue({
      code: "custom",
      message: 'Enter a JSON array of at least two strings, e.g. ["Red", "Blue"].',
    });
  }
});

/** JSON string or array of strings used as the expected answer. */
const questionAnswerText = requiredText(20_000).superRefine((value, context) => {
  const parsed = readJsonText(value);
  if (!parsed.ok) {
    context.addIssue({ code: "custom", message: parsed.message });
    return;
  }
  if (typeof parsed.value === "string") {
    if (!parsed.value.trim()) {
      context.addIssue({ code: "custom", message: "Enter a non-empty answer." });
    }
    return;
  }
  if (!isStringList(parsed.value, 2)) {
    context.addIssue({
      code: "custom",
      message: 'Enter a JSON string or an array of at least two strings, e.g. "cat" or ["first", "second"].',
    });
  }
});

const optionalAge = z.preprocess(
  (value) => (value === "" || value === null || value === undefined || value === 0 ? null : Number(value)),
  z.number().int().min(3).max(18).nullable(),
);

function parseJson(value: string | undefined): Record<string, unknown> | undefined {
  if (!value) return undefined;
  const parsed: unknown = JSON.parse(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Expected a JSON object.");
  }
  return parsed as Record<string, unknown>;
}

export const roleSchema = z.object({
  code: requiredText(50).regex(/^[a-z0-9_]+$/),
  name: requiredText(100),
  description: optionalText(500),
});

export const permissionSchema = z.object({
  code: requiredText(100).regex(/^[a-z0-9._]+$/),
  name: requiredText(120),
  description: optionalText(500),
});

export const curriculumSchema = z.object({
  code: requiredText(40).regex(/^[a-z0-9-]+$/),
  name: requiredText(150),
  framework: requiredText(60).regex(/^[a-z0-9_-]+$/).default("makenna_core"),
  version: requiredText(20).default("1.0"),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
  description: optionalText(2000),
  sourceReference: optionalText(4000),
  sourceUrl: optionalHttpUrl,
});

export const subjectSchema = z.object({
  curriculumId: requiredText(36),
  code: requiredText(40).regex(/^[a-z0-9-]+$/),
  name: requiredText(120),
  description: optionalText(2000),
  displayOrder: number.default(0),
  iconName: optionalText(60),
  color: optionalText(30),
  isActive: boolean.default(true),
  minAge: number.min(3).max(18).default(5),
  maxAge: number.min(3).max(18).default(15),
});

export const educationLevelSchema = z.object({
  code: requiredText(20).regex(/^[a-z0-9_]+$/),
  name: requiredText(100),
  displayOrder: number.default(0),
});

export const classSchema = z.object({
  code: requiredText(40).regex(/^[a-z0-9-]+$/),
  name: requiredText(150),
  educationLevelId: requiredText(36),
  minAge: optionalAge,
  maxAge: optionalAge,
});

export const ageGroupSchema = z.object({
  code: requiredText(40).regex(/^[a-z0-9_]+$/),
  name: requiredText(100),
  minAge: number.min(3).max(18),
  maxAge: number.min(3).max(18),
});

export const curriculumSubjectSchema = z.object({
  curriculumId: requiredText(36),
  subjectId: requiredText(36),
});

export const strandSchema = z.object({
  curriculumSubjectId: requiredText(36),
  code: optionalCode(60),
  name: requiredText(120),
  description: optionalText(2000),
  sourceReference: optionalText(4000),
  sourceUrl: optionalHttpUrl,
});

export const subStrandSchema = z.object({
  strandId: requiredText(36),
  code: optionalCode(60),
  name: requiredText(150),
  description: optionalText(2000),
  sourceReference: optionalText(4000),
  sourceUrl: optionalHttpUrl,
});

export const contentStandardSchema = z.object({
  subStrandId: requiredText(36),
  indicatorCode: optionalCode(60),
  description: optionalText(4000),
  sourceReference: optionalText(4000),
  sourceUrl: optionalHttpUrl,
});

export const curriculumIndicatorSchema = z.object({
  contentStandardId: requiredText(36),
  code: optionalCode(60),
  description: optionalText(4000),
  sourceReference: optionalText(4000),
  sourceUrl: optionalHttpUrl,
});

export const learningObjectiveSchema = z.object({
  curriculumIndicatorId: requiredText(36),
  code: optionalCode(60),
  description: requiredText(4000),
  sourceReference: optionalText(4000),
  sourceUrl: optionalHttpUrl,
});

export const lessonSchema = z.object({
  subjectId: requiredText(36),
  code: requiredText(60).regex(/^[a-z0-9-_]+$/),
  title: requiredText(200),
  description: optionalText(4000),
  difficulty: number.min(1).max(5).default(1),
  estimatedMinutes: number.min(1).max(240).default(15),
  isPublished: boolean.default(false),
  sortOrder: number.default(0),
  minAge: number.min(3).max(18).default(5),
  maxAge: number.min(3).max(18).default(15),
  xpReward: number.min(0).max(500).default(20),
  status: z.enum(["draft", "in_review", "approved", "published", "archived"]).default("draft"),
  translations: jsonText,
});

export const quizSchema = z.object({
  curriculumSubjectId: requiredText(36),
  curriculumTopicId: optionalText(36).nullable(),
  curriculumTopicType: z.enum(["strand", "sub_strand", "indicator"]).nullable().optional(),
  code: requiredText(60).regex(/^[a-z0-9-_]+$/),
  title: requiredText(200),
  description: optionalText(4000),
  difficulty: number.min(1).max(5).default(1),
  timeLimitSeconds: number.min(30).max(7200).nullable().optional(),
  passingScore: z.coerce.number().min(0).max(100).default(60),
  isPublished: boolean.default(false),
  sortOrder: number.default(0),
  minAge: number.min(3).max(18).default(5),
  maxAge: number.min(3).max(18).default(15),
  xpReward: number.min(0).max(500).default(30),
  assessmentMode: z.enum(["quiz", "practice", "topic_assessment"]).default("quiz"),
  topic: optionalText(120),
  shuffleQuestions: boolean.default(false),
  shuffleOptions: boolean.default(false),
  maxAttempts: number.min(0).max(50).default(0),
  cooldownMinutes: number.min(0).max(1440).default(0),
}).refine(
  (quiz) => Boolean(quiz.curriculumTopicId) === Boolean(quiz.curriculumTopicType),
  { path: ["curriculumTopicId"], error: "Select both a curriculum topic and its type." },
);

export const gameSchema = z.object({
  code: requiredText(60).regex(/^[a-z0-9-]+$/),
  title: requiredText(200),
  description: optionalText(2000),
  rewardXp: number.min(0).max(500).default(10),
  gameType: requiredText(40).default("practice"),
  minAge: number.min(3).max(18).default(5),
  maxAge: number.min(3).max(18).default(15),
  displayOrder: number.default(0),
  isActive: boolean.default(true),
  instructions: optionalText(1000),
  config: gameConfigText,
});

/**
 * A developer-authored question for a game's question bank. The row is
 * normalised by the game engine when a session starts, so these checks focus
 * on the shape a developer can fix: valid JSON, the right value types, and an
 * ordered question carrying its sequence as a string array.
 */
export const gameQuestionSchema = z
  .object({
    gameId: requiredText(36),
    position: number.min(0).default(0),
    prompt: requiredText(4000),
    passage: optionalText(4000),
    image: optionalText(120),
    choices: questionListText,
    buckets: questionListText,
    ordered: boolean.default(false),
    answer: questionAnswerText,
    pairId: optionalText(60),
    explanation: optionalText(4000),
    isActive: boolean.default(true),
  })
  .superRefine((question, context) => {
    if (!question.ordered) return;
    const parsed = readJsonText(question.answer);
    if (parsed.ok && !Array.isArray(parsed.value)) {
      context.addIssue({
        code: "custom",
        path: ["answer"],
        message: 'Ordered questions need a JSON array answer, e.g. ["first", "second"].',
      });
    }
  });

export const achievementSchema = z.object({
  code: requiredText(60).regex(/^[a-z0-9-]+$/),
  title: requiredText(150),
  description: optionalText(2000),
  iconName: optionalText(60),
  minAge: number.min(3).max(18).default(5),
  maxAge: number.min(3).max(18).default(15),
  displayOrder: number.default(0),
  isActive: boolean.default(true),
});

export const badgeSchema = z.object({
  code: requiredText(60).regex(/^[a-z0-9-]+$/),
  title: requiredText(150),
  description: optionalText(500),
  iconName: optionalText(60),
  criteria: jsonText,
  rewardXp: number.min(0).max(1000).default(0),
  rewardStars: number.min(0).max(100).default(0),
  minAge: number.min(3).max(18).default(5),
  maxAge: number.min(3).max(18).default(15),
  displayOrder: number.default(0),
  isActive: boolean.default(true),
});

export const rewardRuleSchema = z.object({
  code: requiredText(60).regex(/^[a-z0-9_]+$/),
  actionKey: requiredText(60).regex(/^[a-z0-9_]+$/),
  description: optionalText(500),
  xpAmount: number.min(0).max(1000).default(0),
  starsAmount: number.min(0).max(100).default(0),
  maxPerDay: number.min(0).max(1000).default(0),
  isActive: boolean.default(true),
});

export const certificateTemplateSchema = z.object({
  code: requiredText(60).regex(/^[a-z0-9_]+$/),
  title: requiredText(200),
  description: optionalText(500),
  criteria: jsonText,
  isActive: boolean.default(true),
  displayOrder: number.default(0),
});

export const certificateSchema = z.object({
  childId: requiredText(36),
  code: requiredText(80),
  title: requiredText(200),
  issuedAt: requiredText(40),
  metadata: jsonText,
});

export const announcementSchema = z.object({
  code: requiredText(60).regex(/^[a-z0-9-]+$/),
  title: requiredText(150),
  body: requiredText(20_000),
  audience: z.enum(["all", "parents", "students", "admins"]).default("all"),
  isPublished: boolean.default(false),
});

export const featureFlagSchema = z.object({
  key: requiredText(100).regex(/^[a-z0-9._-]+$/),
  enabled: boolean.default(false),
  rolloutPercent: number.min(0).max(100).default(0),
  description: optionalText(1000),
});

export const aiPromptSchema = z.object({
  code: requiredText(60).regex(/^[a-z0-9._-]+$/),
  name: requiredText(120),
  systemPrompt: requiredText(20_000),
  userPromptTemplate: requiredText(20_000),
  version: number.min(1).max(1000).default(1),
  generatorKey: optionalText(60),
  category: optionalText(40),
  description: optionalText(2000),
  isActive: boolean.default(true),
});

export const aiModelSchema = z.object({
  provider: requiredText(60),
  modelName: requiredText(120),
  config: jsonText,
  isActive: boolean.default(false),
});

export const aiJobSchema = z.object({
  jobType: requiredText(40),
  status: z.enum(["queued", "running", "completed", "failed", "cancelled"]).default("queued"),
  payload: jsonText,
});

export const notificationSchema = z.object({
  userId: requiredText(36),
  type: requiredText(40).default("announcement"),
  title: requiredText(150),
  body: optionalText(20_000),
  read: boolean.default(false),
});

export const resourceSchemas = {
  roles: roleSchema,
  permissions: permissionSchema,
  curriculum: curriculumSchema,
  educationLevels: educationLevelSchema,
  classes: classSchema,
  ageGroups: ageGroupSchema,
  subjects: subjectSchema,
  curriculumSubjects: curriculumSubjectSchema,
  strands: strandSchema,
  subStrands: subStrandSchema,
  contentStandards: contentStandardSchema,
  curriculumIndicators: curriculumIndicatorSchema,
  learningObjectives: learningObjectiveSchema,
  lessons: lessonSchema,
  quizzes: quizSchema,
  games: gameSchema,
  gameQuestions: gameQuestionSchema,
  achievements: achievementSchema,
  badges: badgeSchema,
  rewardRules: rewardRuleSchema,
  certificateTemplates: certificateTemplateSchema,
  certificates: certificateSchema,
  announcements: announcementSchema,
  featureFlags: featureFlagSchema,
  aiPrompts: aiPromptSchema,
  aiModels: aiModelSchema,
  aiJobs: aiJobSchema,
  notifications: notificationSchema,
} as const;

export function parseJsonObject(value: string | undefined): Record<string, unknown> | undefined {
  try {
    return parseJson(value);
  } catch {
    throw new Error("Enter valid JSON for this field.");
  }
}
