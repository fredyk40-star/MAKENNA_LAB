import { bigint, boolean, foreignKey, index, int, json, mysqlTable, text, timestamp, unique, varchar } from "drizzle-orm/mysql-core";

import { children } from "./parent-child";
import { users } from "./identity";

/**
 * ADMINISTRATION DOMAIN
 *
 * Notifications, announcements, audit logs, system settings, data deletion
 * requests and feature flags.
 */

export const notifications = mysqlTable(
  "notifications",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    type: varchar("type", { length: 40 }).notNull(),
    title: varchar("title", { length: 150 }).notNull(),
    body: text("body"),
    read: boolean("read").notNull().default(false),
    readAt: timestamp("read_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    index("notifications_user_id_idx").on(table.userId),
    index("notifications_user_read_created_idx").on(table.userId, table.read, table.createdAt),
  ],
);

export const studentNotifications = mysqlTable(
  "student_notifications",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    type: varchar("type", { length: 40 }).notNull(),
    title: varchar("title", { length: 150 }).notNull(),
    body: text("body"),
    read: boolean("read").notNull().default(false),
    readAt: timestamp("read_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    index("student_notifications_child_id_idx").on(table.childId),
    index("student_notifications_child_read_created_idx").on(table.childId, table.read, table.createdAt),
  ],
);

export const pushSubscriptions = mysqlTable(
  "push_subscriptions",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }),
    childId: varchar("child_id", { length: 36 }),
    endpoint: varchar("endpoint", { length: 512 }).notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    userAgent: varchar("user_agent", { length: 255 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    index("push_subscriptions_user_id_idx").on(table.userId),
    index("push_subscriptions_child_id_idx").on(table.childId),
    unique("push_subscriptions_endpoint_unique").on(table.endpoint),
  ],
);

export const announcements = mysqlTable(
  "announcements",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 60 }).notNull(),
    title: varchar("title", { length: 150 }).notNull(),
    body: text("body").notNull(),
    audience: varchar("audience", { length: 30 }).notNull().default("all"),
    isPublished: boolean("is_published").notNull().default(false),
    publishedAt: timestamp("published_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("announcements_code_unique").on(table.code),
  ],
);

/**
 * Client and edge telemetry (uncaught errors, CSP violations, PWA sync
 * failures). Deliberately coarse: no cookies, tokens, emails or free text from
 * learning activity are stored, so reports stay safe to keep for triage.
 */
export const clientEvents = mysqlTable(
  "client_events",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    kind: varchar("kind", { length: 40 }).notNull(),
    level: varchar("level", { length: 20 }).notNull().default("error"),
    message: varchar("message", { length: 500 }),
    source: varchar("source", { length: 500 }),
    pageUrl: varchar("page_url", { length: 500 }),
    userAgent: varchar("user_agent", { length: 300 }),
    metadata: json("metadata"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    index("client_events_kind_created_idx").on(table.kind, table.createdAt),
    index("client_events_created_idx").on(table.createdAt),
  ],
);

export const auditLogs = mysqlTable(
  "audit_logs",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    actorType: varchar("actor_type", { length: 20 }).notNull(),
    actorId: varchar("actor_id", { length: 80 }).notNull(),
    action: varchar("action", { length: 80 }).notNull(),
    entityType: varchar("entity_type", { length: 60 }).notNull(),
    entityId: varchar("entity_id", { length: 80 }).notNull(),
    details: json("details"),
    ipAddress: varchar("ip_address", { length: 45 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    index("audit_logs_entity_idx").on(table.entityType, table.entityId),
    index("audit_logs_created_at_idx").on(table.createdAt),
  ],
);

export const systemSettings = mysqlTable(
  "system_settings",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    key: varchar("key", { length: 100 }).notNull(),
    value: text("value").notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("system_settings_key_unique").on(table.key),
  ],
);

export const dataDeletionRequests = mysqlTable(
  "data_deletion_requests",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    childId: varchar("child_id", { length: 36 }),
    deletionType: varchar("deletion_type", { length: 20 }).notNull().default("account"),
    requestedBy: varchar("requested_by", { length: 80 }).notNull(),
    reason: text("reason"),
    confirmation: text("confirmation"),
    status: varchar("status", { length: 20 }).notNull().default("pending"),
    requestedAt: timestamp("requested_at", { mode: "date" }).notNull().defaultNow(),
    processedAt: timestamp("processed_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    index("data_deletion_requests_user_id_idx").on(table.userId),
    index("data_deletion_requests_child_id_idx").on(table.childId),
  ],
);

/**
 * Immutable consent receipts. Deliberately has no FK to children so evidence
 * survives the cascade deletion of a learner profile.
 */
export const consentReceipts = mysqlTable(
  "consent_receipts",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    parentId: varchar("parent_id", { length: 36 }).notNull(),
    action: varchar("action", { length: 20 }).notNull(),
    consentVersion: varchar("consent_version", { length: 20 }).notNull(),
    purposes: json("purposes").$type<string[]>(),
    policyHash: varchar("policy_hash", { length: 64 }),
    actorId: varchar("actor_id", { length: 36 }).notNull(),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    index("consent_receipts_child_id_idx").on(table.childId),
    index("consent_receipts_parent_id_idx").on(table.parentId),
  ],
);

export const featureFlags = mysqlTable(
  "feature_flags",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    key: varchar("key", { length: 100 }).notNull(),
    enabled: boolean("enabled").notNull().default(false),
    rolloutPercent: int("rollout_percent").notNull().default(0),
    description: text("description"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("feature_flags_key_unique").on(table.key),
  ],
);

/**
 * Shared rate-limit counters. Stored in TiDB so limits apply across every
 * serverless instance, and expiry is tracked in epoch milliseconds to avoid
 * timezone ambiguity.
 */
export const rateLimitBuckets = mysqlTable(
  "rate_limit_buckets",
  {
    bucketKey: varchar("bucket_key", { length: 255 }).notNull().primaryKey(),
    count: int("count").notNull().default(0),
    expiresAtMs: bigint("expires_at_ms", { mode: "number" }).notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    index("rate_limit_buckets_expiry_idx").on(table.expiresAtMs),
  ],
);

/**
 * Immutable proof that a deletion was completed. Deliberately has no FK to
 * users/children so the record survives the cascade it documents.
 */
export const deletionCompletions = mysqlTable(
  "deletion_completions",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    childId: varchar("child_id", { length: 36 }),
    action: varchar("action", { length: 40 }).notNull(),
    details: json("details"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    index("deletion_completions_user_id_idx").on(table.userId),
    index("deletion_completions_child_id_idx").on(table.childId),
  ],
);
