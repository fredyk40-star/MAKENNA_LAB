import "server-only";

import { createHash } from "node:crypto";

import { and, asc, desc, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";

import { AuthError } from "@/lib/auth/errors";
import { db } from "@/lib/db";
import {
  aiConversations,
  aiMessages,
  aiModelConfigs,
  aiPrompts,
  aiSafetyEvents,
  aiTutorSettings,
  aiUsageLogs,
  childCredentials,
} from "@/lib/db/schema";
import type { DeveloperContext } from "@/lib/developer/dto";
import { recordAdminAudit } from "@/lib/developer/audit";
import {
  buildTutorSystemPrompt,
  buildTutorUserPrompt,
  classifyTutorIntent,
  IMMUTABLE_MODERATION_RULES,
  minimizeTutorText,
  resolveTutorPrompt,
  TUTOR_QUICK_ACTIONS,
  tutorAgeBand,
} from "@/lib/ai/tutor-persona";
import { tutorFailureDiagnostic, type TutorFailureStage } from "@/lib/ai/tutor-diagnostics";
import type {
  AiConversationDto,
  AiMessageDto,
  AiTutorConfigDto,
  StudentAiTutorData,
  TutorSourceDto,
} from "@/lib/student/dto";
import { moderationOutputSchema } from "@/lib/validation/ai";
import {
  tutorConfigUpdateSchema,
  tutorMessageSchema,
  tutorOutputSchema,
  tutorResetSchema,
  type TutorConfigInput,
} from "@/lib/validation/ai-tutor";
import {
  AiProviderError,
  generateAiJson,
  isAiConfigured,
  redactAiSecrets,
  resolveAiModelName,
  resolveAiProvider,
  type GeminiResponseSchema,
  type GeminiUsage,
} from "@/services/ai-provider";
import { retrieveApprovedLessons, retrieveKgTutorSources, screenTutorSafety, TUTOR_SAFETY_CATEGORIES } from "@/services/ai-tutor-rag";
import { loadStudent } from "@/services/student";
import { notifyChild } from "@/services/student-notifications";

/**
 * Phase 10: Makenna AI student tutor.
 *
 * Every answer is grounded in approved published lessons, moderated on the
 * server, age-personalised, quota-controlled and stored with a retention
 * expiry. Provider keys are only read server-side by ai-provider.
 */

const DEFAULT_CONFIG: AiTutorConfigDto = {
  hourlyMessageLimit: 20,
  dailyMessageLimit: 80,
  dailyTokenLimit: 120_000,
  maxHistoryMessages: 8,
  retentionDays: 30,
  maxConversationMessages: 100,
};

const INPUT_BLOCKED_MESSAGE =
  "I can’t help with that kind of question. Ask me about one of your approved lessons instead, and I’ll help you learn.";
const OUTPUT_BLOCKED_MESSAGE =
  "I couldn’t safely share that answer. Try asking about a specific lesson or topic, and I’ll help in a different way.";
const PROVIDER_ERROR_MESSAGE = "Makenna AI is taking a short break. Please try again in a moment.";
const UNAVAILABLE_MESSAGE =
  "I don’t have that in your approved lessons yet. Ask me about a lesson you have in your learning portal.";

const str: GeminiResponseSchema = { type: "STRING" };
const bool: GeminiResponseSchema = { type: "BOOLEAN" };
const strArray: GeminiResponseSchema = { type: "ARRAY", items: str };

const TUTOR_OUTPUT_JSON_SCHEMA: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    answer: str,
    hint: str,
    sourcesUsed: strArray,
    followUps: strArray,
    outOfScope: bool,
  },
  required: ["answer", "sourcesUsed", "followUps", "outOfScope"],
};

const TUTOR_MODERATION_JSON_SCHEMA: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    safe: bool,
    severity: { type: "STRING", enum: ["low", "medium", "high"] },
    categories: strArray,
    reasons: strArray,
  },
  required: ["safe", "severity", "categories", "reasons"],
};

const redactSecrets = redactAiSecrets;

function toIso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function parseSources(value: unknown): TutorSourceDto[] | undefined {
  let parsed: unknown = value;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return undefined;
    }
  }
  if (!Array.isArray(parsed)) return undefined;
  return parsed
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .slice(0, 3)
    .map((item) => ({
      id: String(item.id ?? ""),
      lessonId: String(item.lessonId ?? ""),
      lessonTitle: String(item.lessonTitle ?? ""),
      subjectName: String(item.subjectName ?? ""),
      title: String(item.title ?? ""),
      snippet: String(item.snippet ?? ""),
      imageAvailable: Boolean(item.imageAvailable),
    }))
    .filter((item) => item.id && item.lessonTitle);
}

async function getTutorSettings(): Promise<AiTutorConfigDto> {
  const [row] = await db
    .select()
    .from(aiTutorSettings)
    .where(eq(aiTutorSettings.id, "default"))
    .limit(1);
  if (!row) return DEFAULT_CONFIG;
  return {
    hourlyMessageLimit: row.hourlyMessageLimit,
    dailyMessageLimit: row.dailyMessageLimit,
    dailyTokenLimit: row.dailyTokenLimit,
    maxHistoryMessages: row.maxHistoryMessages,
    retentionDays: row.retentionDays,
    maxConversationMessages: row.maxConversationMessages,
  };
}

export async function getStudentTutorConfig(): Promise<AiTutorConfigDto> {
  return getTutorSettings();
}

/**
 * Lets the signed-in learner toggle the AI tutor for their own child profile.
 * The flag lives on `child_credentials.ai_tutor_enabled` and is what the tutor
 * permission gate (`assertTutorPermission`) checks on every tutor request.
 */
export async function setStudentAiTutorEnabled(childId: string, enabled: boolean): Promise<void> {
  await db
    .update(childCredentials)
    .set({ aiTutorEnabled: enabled, updatedAt: new Date() })
    .where(eq(childCredentials.childId, childId));
}

export async function updateStudentTutorConfig(
  context: DeveloperContext,
  rawInput: unknown,
): Promise<AiTutorConfigDto> {
  const parsed = tutorConfigUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AuthError("invalid_input", "Check the tutor limit fields and try again.");
  }
  const input: TutorConfigInput = parsed.data;
  const now = new Date();
  await db
    .insert(aiTutorSettings)
    .values({ id: "default", ...input, updatedBy: context.user.id, createdAt: now, updatedAt: now })
    .onDuplicateKeyUpdate({
      set: { ...input, updatedBy: context.user.id, updatedAt: now },
    });
  await recordAdminAudit(context, "ai_tutor_config.updated", "ai_tutor_settings", "default", input);
  return getTutorSettings();
}

function assertTutorPermission(identity: { permissions: { aiTutorEnabled: boolean } }): void {
  if (!identity.permissions.aiTutorEnabled) {
    throw new AuthError("unauthorized", "Your parent has disabled Makenna AI.");
  }
}

function assertTutorConfigured(): void {
  if (!isAiConfigured()) {
    throw new AuthError("not_configured", "Makenna AI is not set up yet. Please try again later.");
  }
}

async function tutorConfiguration() {
  const [savedPrompt] = await db
    .select()
    .from(aiPrompts)
    .where(eq(aiPrompts.code, "student_tutor_v1"))
    .limit(1);
  const activeModels = await db
    .select()
    .from(aiModelConfigs)
    .where(eq(aiModelConfigs.isActive, true))
    .orderBy(desc(aiModelConfigs.updatedAt))
    .limit(5);
  const provider = resolveAiProvider();
  const model = activeModels.find((row) => row.provider === provider) ?? activeModels[0];
  return {
    prompt: resolveTutorPrompt(savedPrompt),
    modelName: resolveAiModelName(model?.modelName),
  };
}

async function conversationMessages(conversationId: string): Promise<AiMessageDto[]> {
  const rows = await db
    .select()
    .from(aiMessages)
    .where(eq(aiMessages.conversationId, conversationId))
    .orderBy(asc(aiMessages.createdAt));
  return rows.map((row) => ({
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
    safetyStatus: row.safetyStatus,
    intent: row.intent,
    sources: parseSources(row.sources),
  }));
}

/** Hash of the minimized child text repeated in the last few minutes. */
function tutorContentHash(childId: string, message: string, intent: string): string {
  return createHash("sha256")
    .update(`${childId}\n${intent}\n${minimizeTutorText(message)}`)
    .digest("hex");
}

async function recentlyReviewed(conversationId: string, contentHash: string): Promise<boolean> {
  const [row] = await db
    .select({ id: aiMessages.id })
    .from(aiMessages)
    .where(
      and(
        eq(aiMessages.conversationId, conversationId),
        eq(aiMessages.role, "user"),
        eq(aiMessages.contentHash, contentHash),
        gte(aiMessages.createdAt, new Date(Date.now() - 5 * 60 * 1000)),
      ),
    )
    .limit(1);
  return Boolean(row);
}

async function conversationDto(conversationId: string): Promise<AiConversationDto> {
  const [row] = await db
    .select()
    .from(aiConversations)
    .where(eq(aiConversations.id, conversationId))
    .limit(1);
  if (!row) throw new AuthError("not_found", "Conversation not found.");
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    expiresAt: toIso(row.expiresAt),
    messages: await conversationMessages(conversationId),
  };
}

export async function purgeExpiredTutorConversations(childId?: string): Promise<number> {
  const now = new Date();
  const conditions = [lt(aiConversations.expiresAt, now)];
  if (childId) conditions.push(eq(aiConversations.childId, childId));
  const expired = await db
    .select({ id: aiConversations.id })
    .from(aiConversations)
    .where(and(...conditions));
  if (expired.length === 0) return 0;
  await db
    .delete(aiConversations)
    .where(inArray(aiConversations.id, expired.map((row) => row.id)));
  return expired.length;
}

async function activeConversation(childId: string, parentUserId: string, conversationId?: string) {
  const now = new Date();
  const conditions = [
    eq(aiConversations.childId, childId),
    eq(aiConversations.userId, parentUserId),
    or(isNull(aiConversations.expiresAt), gte(aiConversations.expiresAt, now))!,
  ];
  if (conversationId) conditions.push(eq(aiConversations.id, conversationId));
  const [row] = await db
    .select()
    .from(aiConversations)
    .where(and(...conditions))
    .orderBy(desc(aiConversations.createdAt))
    .limit(1);
  if (conversationId && !row) throw new AuthError("not_found", "Conversation not found.");
  return row ?? null;
}

export async function getStudentAiTutorData(childId: string): Promise<StudentAiTutorData> {
  const loaded = await loadStudent(childId);
  assertTutorPermission(loaded.identity);
  const config = await getTutorSettings();
  const { modelName } = await tutorConfiguration();
  await purgeExpiredTutorConversations(childId);
  const conversation = await activeConversation(childId, loaded.parentUserId);

  return {
    identity: loaded.identity,
    available: isAiConfigured(),
    modelName,
    conversation: conversation ? await conversationDto(conversation.id) : null,
    tutorName: "Makenna AI",
    ageBand: tutorAgeBand(loaded.identity.ageYears),
    quickActions: TUTOR_QUICK_ACTIONS,
    retentionDays: config.retentionDays,
  };
}

async function assertQuota(childId: string, parentUserId: string, config: AiTutorConfigDto): Promise<void> {
  const now = new Date();
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [hourly] = await db
    .select({ value: sql<number>`count(*)` })
    .from(aiMessages)
    .innerJoin(aiConversations, eq(aiConversations.id, aiMessages.conversationId))
    .where(
      and(
        eq(aiConversations.childId, childId),
        eq(aiMessages.role, "user"),
        gte(aiMessages.createdAt, hourAgo),
      ),
    );
  if (Number(hourly?.value ?? 0) >= config.hourlyMessageLimit) {
    throw new AuthError("too_many_attempts", "You’ve reached your tutor limit for this hour. Try again later.");
  }

  const [daily] = await db
    .select({ value: sql<number>`count(*)` })
    .from(aiMessages)
    .innerJoin(aiConversations, eq(aiConversations.id, aiMessages.conversationId))
    .where(
      and(
        eq(aiConversations.childId, childId),
        eq(aiMessages.role, "user"),
        gte(aiMessages.createdAt, dayAgo),
      ),
    );
  if (Number(daily?.value ?? 0) >= config.dailyMessageLimit) {
    throw new AuthError("too_many_attempts", "You’ve reached today’s tutor limit. Try again tomorrow.");
  }

  const [tokens] = await db
    .select({ value: sql<number>`coalesce(sum(${aiUsageLogs.inputTokens} + ${aiUsageLogs.outputTokens}), 0)` })
    .from(aiUsageLogs)
    .where(
      and(
        eq(aiUsageLogs.userId, parentUserId),
        eq(aiUsageLogs.operation, "student_tutor"),
        gte(aiUsageLogs.createdAt, dayAgo),
      ),
    );
  if (Number(tokens?.value ?? 0) >= config.dailyTokenLimit) {
    throw new AuthError("too_many_attempts", "Today’s AI learning budget is full. Try again tomorrow.");
  }
}

async function logUsage(input: {
  userId: string;
  modelName: string;
  usage?: GeminiUsage;
  success: boolean;
  errorDetails?: string;
}): Promise<void> {
  await db.insert(aiUsageLogs).values({
    userId: input.userId,
    modelName: input.modelName,
    operation: "student_tutor",
    inputTokens: input.usage?.inputTokens ?? 0,
    outputTokens: input.usage?.outputTokens ?? 0,
    costUsd: 0,
    success: input.success,
    // Never persist provider bodies or child text in telemetry; codes only.
    errorDetails: input.errorDetails ? redactSecrets(input.errorDetails).slice(0, 120) : null,
  });
}

function failureDiagnostic(stage: TutorFailureStage, error: unknown): string {
  if (error instanceof AiProviderError) return tutorFailureDiagnostic(stage, error);
  return tutorFailureDiagnostic(stage, {});
}

async function logSafetyEvent(input: {
  userId: string;
  conversationId: string;
  eventType: string;
  severity: string;
  categories: string[];
  reasons: string[];
}): Promise<void> {
  await db.insert(aiSafetyEvents).values({
    userId: input.userId,
    eventType: input.eventType,
    severity: input.severity.slice(0, 20),
    details: {
      categories: input.categories,
      reasons: input.reasons,
      conversationId: input.conversationId,
      blocked: true,
    },
    resolved: false,
  });
}

async function moderateAnswer(input: {
  userId: string;
  answer: string;
  modelName: string;
}): Promise<{
  safe: boolean;
  severity: string;
  categories: string[];
  reasons: string[];
  usage: GeminiUsage;
}> {
  const zeroUsage: GeminiUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  const obvious = screenTutorSafety(input.answer);
  if (obvious.blocked) {
    return {
      safe: false,
      severity: "high",
      categories: obvious.categories,
      reasons: obvious.reasons,
      usage: zeroUsage,
    };
  }
  let result;
  try {
    result = await generateAiJson({
      modelName: input.modelName,
      // The developer-editable moderation prompt is deliberately excluded:
      // safety policy must not be weakened by an admin-editable instruction.
      systemInstruction: `${IMMUTABLE_MODERATION_RULES}\nReturn only valid JSON with safe, severity, categories and reasons.`,
      prompt: JSON.stringify({ answer: input.answer }).slice(0, 12_000),
      temperature: 0,
      maxOutputTokens: 768,
      timeoutMs: 20_000,
      responseSchema: TUTOR_MODERATION_JSON_SCHEMA,
    });
  } catch (error) {
    await logUsage({
      userId: input.userId,
      modelName: error instanceof AiProviderError ? error.modelName ?? input.modelName : input.modelName,
      success: false,
      errorDetails: failureDiagnostic("moderation", error),
    });
    if (error instanceof AiProviderError && error.code === "too_many_attempts") throw error;
    throw new AuthError("internal_error", PROVIDER_ERROR_MESSAGE);
  }
  const parsed = moderationOutputSchema.safeParse(result.data);
  if (!parsed.success) {
    await logUsage({
      userId: input.userId,
      modelName: result.modelName,
      usage: result.usage,
      success: false,
      errorDetails: tutorFailureDiagnostic("moderation", {
        provider: result.provider,
        details: "invalid_output",
      }),
    });
    throw new AuthError("internal_error", PROVIDER_ERROR_MESSAGE);
  }
  // The model's free-text reasons and categories can echo a child's own words,
  // so keep only known fixed codes and discard everything else.
  const categories = parsed.data.categories
    .filter((category) => TUTOR_SAFETY_CATEGORIES.has(category))
    .slice(0, 10);
  const safeCategories = categories.length > 0 ? categories : ["policy_review"];
  return {
    safe: parsed.data.safe,
    severity: parsed.data.severity,
    categories: safeCategories,
    reasons: safeCategories.map((category) => `moderation_flagged:${category}`),
    usage: result.usage,
  };
}

async function touchConversation(input: {
  conversationId: string;
  messageCount: number;
  retentionDays: number;
  safetyStatus: string;
}): Promise<void> {
  const now = new Date();
  await db
    .update(aiConversations)
    .set({
      updatedAt: now,
      lastMessageAt: now,
      messageCount: input.messageCount,
      safetyStatus: input.safetyStatus,
      expiresAt: new Date(now.getTime() + input.retentionDays * 24 * 60 * 60 * 1000),
    })
    .where(eq(aiConversations.id, input.conversationId));
}

async function resolveConversation(input: {
  childId: string;
  parentUserId: string;
  conversationId?: string;
  config: AiTutorConfigDto;
}) {
  const existing = await activeConversation(input.childId, input.parentUserId, input.conversationId);
  if (existing && existing.messageCount < input.config.maxConversationMessages - 1) {
    return { id: existing.id, createdAt: existing.createdAt, startedNew: false, messageCount: existing.messageCount };
  }

  const now = new Date();
  const [created] = await db
    .insert(aiConversations)
    .values({
      userId: input.parentUserId,
      childId: input.childId,
      safetyStatus: "clear",
      messageCount: 0,
      lastMessageAt: now,
      expiresAt: new Date(now.getTime() + input.config.retentionDays * 24 * 60 * 60 * 1000),
    })
    .$returningId();
  return { id: created.id, createdAt: now, startedNew: true, messageCount: 0 };
}

export async function sendStudentAiMessage(childId: string, rawInput: unknown): Promise<AiConversationDto> {
  const parsedInput = tutorMessageSchema.safeParse(rawInput);
  if (!parsedInput.success) {
    throw new AuthError("invalid_input", "Type a question for your tutor.");
  }
  const input = parsedInput.data;
  const loaded = await loadStudent(childId);
  assertTutorPermission(loaded.identity);
  assertTutorConfigured();

  const config = await getTutorSettings();
  const { prompt, modelName } = await tutorConfiguration();

  await assertQuota(childId, loaded.parentUserId, config);
  await purgeExpiredTutorConversations(childId);
  const conversation = await resolveConversation({
    childId,
    parentUserId: loaded.parentUserId,
    conversationId: input.conversationId,
    config,
  });
  const history = await conversationMessages(conversation.id);
  const intent = classifyTutorIntent(input.message);
  const contentHash = tutorContentHash(childId, input.message, intent);
  const blockedInput = screenTutorSafety(input.message);
  if (
    !conversation.startedNew &&
    (await recentlyReviewed(conversation.id, contentHash))
  ) {
    return conversationDto(conversation.id);
  }

  if (blockedInput.blocked) {
    await db.insert(aiMessages).values([
      {
        conversationId: conversation.id,
        role: "user",
        content: "[blocked question]",
        contentHash,
        safetyStatus: "blocked",
        intent,
      },
      {
        conversationId: conversation.id,
        role: "assistant",
        content: INPUT_BLOCKED_MESSAGE,
        contentHash,
        modelName,
        safetyStatus: "blocked",
        intent,
      },
    ]);
    await touchConversation({
      conversationId: conversation.id,
      messageCount: conversation.messageCount + 2,
      retentionDays: config.retentionDays,
      safetyStatus: "blocked",
    });
    await logSafetyEvent({
      userId: loaded.parentUserId,
      conversationId: conversation.id,
      eventType: "tutor_input_blocked",
      severity: "high",
      categories: blockedInput.categories,
      reasons: blockedInput.reasons,
    });
    await logUsage({ userId: loaded.parentUserId, modelName, success: true });
    return conversationDto(conversation.id);
  }

  const sources = await retrieveApprovedLessons(loaded.identity, input.message, 3);
  const kgSources = await retrieveKgTutorSources(loaded.identity, input.message, 3);
  // Merge both lesson catalog and KG phonics blueprint as tutor grounding context.
  // KG sources are appended after the existing approved lessons so they serve as
  // supplemental context without overwriting the primary lesson data.
  const mergedSources = [...sources, ...kgSources];
  const hintAlreadyGiven = history.some(
    (message) => message.role === "assistant" && message.safetyStatus !== "blocked",
  );
  const systemInstruction = buildTutorSystemPrompt({
    identity: loaded.identity,
    sources: mergedSources,
    intent,
    basePrompt: prompt.systemPrompt,
    hintAlreadyGiven,
    startedNewConversation: conversation.startedNew,
  });
  const recentHistory = history
    .slice(-config.maxHistoryMessages)
    .map(
      (message) =>
        `${message.role === "user" ? "Student" : "Makenna AI"}: ${minimizeTutorText(message.content)}`,
    )
    .join("\n");
  const userPrompt = `${buildTutorUserPrompt({
    message: input.message,
    intent,
    sources: mergedSources,
    template: prompt.userPromptTemplate,
    ageBand: tutorAgeBand(loaded.identity.ageYears),
  })}\n\nRecent conversation:\n${recentHistory || "none"}`;

  let generation;
  try {
    generation = await generateAiJson({
      modelName,
      systemInstruction,
      prompt: userPrompt,
      temperature: 0.4,
      maxOutputTokens: tutorAgeBand(loaded.identity.ageYears) === "5-7" ? 600 : 1100,
      timeoutMs: 25_000,
      responseSchema: TUTOR_OUTPUT_JSON_SCHEMA,
    });
  } catch (error) {
    await logUsage({
      userId: loaded.parentUserId,
      modelName: error instanceof AiProviderError ? error.modelName ?? modelName : modelName,
      success: false,
      errorDetails: failureDiagnostic("generation", error),
    });
    if (error instanceof AiProviderError && error.code === "too_many_attempts") throw error;
    throw new AuthError("internal_error", PROVIDER_ERROR_MESSAGE);
  }

  const parsed = tutorOutputSchema.safeParse(generation.data);
  if (!parsed.success) {
    await logUsage({
      userId: loaded.parentUserId,
      modelName: generation.modelName,
      usage: generation.usage,
      success: false,
      errorDetails: tutorFailureDiagnostic("generation", {
        provider: generation.provider,
        details: "invalid_output",
      }),
    });
    throw new AuthError("internal_error", PROVIDER_ERROR_MESSAGE);
  }

  const usedSourceIds = new Set(parsed.data.sourcesUsed);
  const usedSources = sources.filter((source) => usedSourceIds.has(source.id));
  let answer = [parsed.data.hint?.trim() ? `Hint: ${parsed.data.hint.trim()}` : "", parsed.data.answer]
    .filter(Boolean)
    .join("\n\n");
  if (parsed.data.outOfScope && sources.length === 0 && !/don.t have that in your approved lessons/i.test(answer)) {
    answer = UNAVAILABLE_MESSAGE;
  }
  answer = redactSecrets(answer).slice(0, 5000);

  const moderation = await moderateAnswer({
    userId: loaded.parentUserId,
    answer,
    modelName: generation.modelName,
  });
  let safetyStatus = "clear";
  if (!moderation.safe) {
    answer = OUTPUT_BLOCKED_MESSAGE;
    safetyStatus = "blocked";
    await logSafetyEvent({
      userId: loaded.parentUserId,
      conversationId: conversation.id,
      eventType: "tutor_output_blocked",
      severity: moderation.severity,
      categories: moderation.categories,
      reasons: moderation.reasons,
    });
  }

  await db.insert(aiMessages).values([
    {
      conversationId: conversation.id,
      role: "user",
      content: input.message,
      contentHash,
      safetyStatus: "clear",
      intent,
    },
    {
      conversationId: conversation.id,
      role: "assistant",
      content: answer,
      contentHash,
      modelName: generation.modelName,
      safetyStatus,
      intent,
      sources: usedSources.length ? usedSources : null,
    },
  ]);
  await touchConversation({
    conversationId: conversation.id,
    messageCount: conversation.messageCount + 2,
    retentionDays: config.retentionDays,
    safetyStatus,
  });
  await logUsage({
    userId: loaded.parentUserId,
    modelName: generation.modelName,
    usage: {
      inputTokens: generation.usage.inputTokens + moderation.usage.inputTokens,
      outputTokens: generation.usage.outputTokens + moderation.usage.outputTokens,
      totalTokens: generation.usage.totalTokens + moderation.usage.totalTokens,
    },
    success: true,
  });

  void notifyChild({
    childId,
    type: "ai-tutor",
    title: "Makenna AI replied",
    body: "Your tutor has a new answer for you.",
    url: "/student/ai-tutor",
    tag: "ai-tutor",
  });

  return conversationDto(conversation.id);
}

export async function resetStudentAiConversation(childId: string, rawInput: unknown): Promise<{ ok: true }> {
  const parsed = tutorResetSchema.safeParse(rawInput ?? {});
  if (!parsed.success) throw new AuthError("invalid_input", "Invalid conversation selection.");
  const loaded = await loadStudent(childId);
  assertTutorPermission(loaded.identity);
  const conversation = await activeConversation(childId, loaded.parentUserId, parsed.data.conversationId);
  if (!conversation) throw new AuthError("not_found", "Conversation not found.");
  await db.delete(aiConversations).where(eq(aiConversations.id, conversation.id));
  return { ok: true };
}
