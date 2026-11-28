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
    status: varchar("status", { length: 20 }).notNull().default("queued"),
    payload: json("payload"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    index("ai_generation_jobs_user_id_idx").on(table.userId),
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
    reviewStatus: varchar("review_status", { length: 20 }).notNull().default("pending"),
    reviewedAt: timestamp("reviewed_at", { mode: "date" }),
    reviewedBy: varchar("reviewed_by", { length: 36 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.jobId], foreignColumns: [aiGenerationJobs.id] }).onDelete("cascade").onUpdate("cascade"),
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
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("ai_prompts_code_unique").on(table.code),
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

export const aiConversations = mysqlTable(
  "ai_conversations",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    childId: varchar("child_id", { length: 36 }).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    index("ai_conversations_user_id_idx").on(table.userId),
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
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.conversationId], foreignColumns: [aiConversations.id] }).onDelete("cascade").onUpdate("cascade"),
    index("ai_messages_conversation_idx").on(table.conversationId),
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
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    index("ai_usage_logs_user_id_idx").on(table.userId),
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
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    index("ai_safety_events_user_id_idx").on(table.userId),
  ],
);
