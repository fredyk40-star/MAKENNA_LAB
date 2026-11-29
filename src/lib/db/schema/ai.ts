import { boolean, double, foreignKey, index, int, json, mysqlTable, text, timestamp, unique, varchar } from "drizzle-orm/mysql-core";

import { children } from "./parent-child";
import { users } from "./identity";

/**
 * AI DOMAIN
 *
 * AI generation jobs, generated content, prompts, model configs, conversations,
 * usage logs and safety events.
 */

export const aiGenerationJobs = mysqlTable(
  "ai_generation_jobs",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    jobType: varchar("job_type", { length: 40 }).notNull(),
    generationType: varchar("generation_type", { length: 30 }).notNull().default("lesson"),
    status: varchar("status", { length: 20 }).notNull().default("queued"),
    payload: json("payload"),
    requestKey: varchar("request_key", { length: 64 }),
    subjectId: varchar("subject_id", { length: 36 }),
    ageGroupId: varchar("age_group_id", { length: 36 }),
    promptCode: varchar("prompt_code", { length: 80 }),
    promptVersion: int("prompt_version"),
    modelName: varchar("model_name", { length: 120 }),
    tokensInput: int("tokens_input").notNull().default(0),
    tokensOutput: int("tokens_output").notNull().default(0),
    tokensTotal: int("tokens_total").notNull().default(0),
    progress: int("progress").notNull().default(0),
    attempts: int("attempts").notNull().default(0),
    errorDetails: text("error_details"),
    resultContentId: varchar("result_content_id", { length: 36 }),
    startedAt: timestamp("started_at", { mode: "date" }),
    completedAt: timestamp("completed_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    index("ai_generation_jobs_user_id_idx").on(table.userId),
    unique("ai_generation_jobs_request_key_unique").on(table.requestKey),
    index("ai_generation_jobs_status_created_idx").on(table.status, table.createdAt),
    index("ai_generation_jobs_user_created_idx").on(table.userId, table.createdAt),
  ],
);

export const aiGeneratedContent = mysqlTable(
  "ai_generated_content",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    jobId: varchar("job_id", { length: 36 }).notNull(),
    contentType: varchar("content_type", { length: 30 }).notNull(),
    content: json("content").notNull(),
    metadata: json("metadata"),
    reviewStatus: varchar("review_status", { length: 20 }).notNull().default("draft"),
    safetyStatus: varchar("safety_status", { length: 20 }).notNull().default("pending"),
    /** Hash of the exact content that was moderated, so edits force re-review. */
    contentHash: varchar("content_hash", { length: 64 }),
    version: int("version").notNull().default(1),
    publishedRefType: varchar("published_ref_type", { length: 30 }),
    publishedRefId: varchar("published_ref_id", { length: 36 }),
    publishedAt: timestamp("published_at", { mode: "date" }),
    reviewedAt: timestamp("reviewed_at", { mode: "date" }),
    reviewedBy: varchar("reviewed_by", { length: 36 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.jobId], foreignColumns: [aiGenerationJobs.id] }).onDelete("cascade").onUpdate("cascade"),
    index("ai_generated_content_review_idx").on(table.reviewStatus, table.createdAt),
  ],
);

export const aiPrompts = mysqlTable(
  "ai_prompts",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 60 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    systemPrompt: text("system_prompt").notNull(),
    userPromptTemplate: text("user_prompt_template").notNull(),
    version: int("version").notNull().default(1),
    generatorKey: varchar("generator_key", { length: 60 }),
    category: varchar("category", { length: 40 }).notNull().default("general"),
    description: text("description"),
    isActive: boolean("is_active").notNull().default(true),
    parentId: varchar("parent_id", { length: 36 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("ai_prompts_code_unique").on(table.code),
    index("ai_prompts_generator_active_idx").on(table.generatorKey, table.isActive),
  ],
);

export const aiModelConfigs = mysqlTable(
  "ai_model_configs",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    provider: varchar("provider", { length: 60 }).notNull(),
    modelName: varchar("model_name", { length: 120 }).notNull(),
    config: json("config"),
    isActive: boolean("is_active").notNull().default(false),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
);

export const aiTutorSettings = mysqlTable(
  "ai_tutor_settings",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey(),
    hourlyMessageLimit: int("hourly_message_limit").notNull().default(20),
    dailyMessageLimit: int("daily_message_limit").notNull().default(80),
    dailyTokenLimit: int("daily_token_limit").notNull().default(120000),
    maxHistoryMessages: int("max_history_messages").notNull().default(8),
    retentionDays: int("retention_days").notNull().default(30),
    maxConversationMessages: int("max_conversation_messages").notNull().default(100),
    moderationEnabled: boolean("moderation_enabled").notNull().default(true),
    updatedBy: varchar("updated_by", { length: 36 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
);

export const aiConversations = mysqlTable(
  "ai_conversations",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    childId: varchar("child_id", { length: 36 }).notNull(),
    safetyStatus: varchar("safety_status", { length: 20 }).notNull().default("clear"),
    messageCount: int("message_count").notNull().default(0),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
    lastMessageAt: timestamp("last_message_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    index("ai_conversations_user_id_idx").on(table.userId),
    index("ai_conversations_child_idx").on(table.childId, table.createdAt),
    index("ai_conversations_expiry_idx").on(table.expiresAt),
  ],
);

export const aiMessages = mysqlTable(
  "ai_messages",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    conversationId: varchar("conversation_id", { length: 36 }).notNull(),
    role: varchar("role", { length: 20 }).notNull(),
    content: text("content").notNull(),
    modelName: varchar("model_name", { length: 120 }),
    safetyStatus: varchar("safety_status", { length: 20 }).notNull().default("clear"),
    contentHash: varchar("content_hash", { length: 64 }),
    intent: varchar("intent", { length: 40 }),
    sources: json("sources"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.conversationId], foreignColumns: [aiConversations.id] }).onDelete("cascade").onUpdate("cascade"),
    index("ai_messages_conversation_idx").on(table.conversationId),
    index("ai_messages_content_hash_idx").on(table.contentHash),
  ],
);

export const aiUsageLogs = mysqlTable(
  "ai_usage_logs",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    modelName: varchar("model_name", { length: 120 }).notNull(),
    operation: varchar("operation", { length: 40 }).notNull(),
    inputTokens: int("input_tokens").notNull().default(0),
    outputTokens: int("output_tokens").notNull().default(0),
    costUsd: double("cost_usd").notNull().default(0),
    jobId: varchar("job_id", { length: 36 }),
    success: boolean("success").notNull().default(true),
    errorDetails: text("error_details"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    index("ai_usage_logs_user_id_idx").on(table.userId),
    index("ai_usage_logs_user_created_idx").on(table.userId, table.createdAt),
    index("ai_usage_logs_job_idx").on(table.jobId),
  ],
);

export const aiSafetyEvents = mysqlTable(
  "ai_safety_events",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    eventType: varchar("event_type", { length: 40 }).notNull(),
    severity: varchar("severity", { length: 20 }).notNull(),
    details: json("details"),
    resolved: boolean("resolved").notNull().default(false),
    jobId: varchar("job_id", { length: 36 }),
    contentId: varchar("content_id", { length: 36 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    index("ai_safety_events_user_id_idx").on(table.userId),
    index("ai_safety_events_job_idx").on(table.jobId),
  ],
);
