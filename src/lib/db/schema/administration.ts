import { bigint, boolean, foreignKey, index, int, json, mysqlTable, text, timestamp, unique, varchar } from "drizzle-orm/mysql-core";

import { children } from "./parent-child";
import { users } from "./identity";
import type { NotificationAttachment } from "@/lib/notifications/attachments";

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
    senderName: varchar("sender_name", { length: 80 }),
    attachments: json("attachments").$type<NotificationAttachment[] | null>(),
    actionLabel: varchar("action_label", { length: 40 }),
    actionUrl: varchar("action_url", { length: 2048 }),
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
    subjectId: varchar("subject_id", { length: 36 }),
    contentId: varchar("content_id", { length: 36 }),
    contentKind: varchar("content_kind", { length: 20 }),
    type: varchar("type", { length: 40 }).notNull(),
    title: varchar("title", { length: 150 }).notNull(),
    body: text("body"),
    senderName: varchar("sender_name", { length: 80 }),
    attachments: json("attachments").$type<NotificationAttachment[] | null>(),
    actionLabel: varchar("action_label", { length: 40 }),
    actionUrl: varchar("action_url", { length: 2048 }),
    read: boolean("read").notNull().default(false),
    readAt: timestamp("read_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    index("student_notifications_child_id_idx").on(table.childId),
    index("student_notifications_child_read_created_idx").on(table.childId, table.read, table.createdAt),
    index("student_notifications_child_subject_read_idx").on(table.childId, table.subjectId, table.read),
    index("student_notifications_child_content_read_idx").on(table.childId, table.contentKind, table.contentId, table.read),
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
    /** Fingerprint of the VAPID public key this subscription was created with. */
    vapidKeyVersion: varchar("vapid_key_version", { length: 64 }),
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

/**
 * Failed push deliveries are queued here instead of being dropped. A worker
 * retries pending rows with exponential backoff; permanently failed rows are
 * kept for inspection until the retention sweep removes them.
 */
export const pushOutbox = mysqlTable(
  "push_outbox",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    endpoint: varchar("endpoint", { length: 512 }).notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    payload: json("payload").$type<Record<string, unknown>>().notNull(),
    eventType: varchar("event_type", { length: 40 }),
    /** VAPID key version captured when the delivery failed. */
    vapidKeyVersion: varchar("vapid_key_version", { length: 64 }),
    status: varchar("status", { length: 20 }).notNull().default("pending"),
    attempts: int("attempts").notNull().default(0),
    lastError: text("last_error"),
    nextAttemptAt: timestamp("next_attempt_at", { mode: "date" }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    index("push_outbox_status_next_idx").on(table.status, table.nextAttemptAt),
    index("push_outbox_event_type_idx").on(table.eventType),
  ],
);

/** Per-account notification event preferences.
 *
 * A missing row means "enabled" (opt-out model), so existing accounts keep
 * receiving every alert until they explicitly turn a category off. `ownerKey`
 * is `<user|child>:<id>:<eventType>`, which makes the unique constraint reliable
 * even though exactly one of the FK columns is null.
 */
export const notificationPreferences = mysqlTable(
  "notification_preferences",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    ownerKey: varchar("owner_key", { length: 160 }).notNull(),
    userId: varchar("user_id", { length: 36 }),
    childId: varchar("child_id", { length: 36 }),
    eventType: varchar("event_type", { length: 40 }).notNull(),
    enabled: boolean("enabled").notNull().default(true),
    /** When true, the child cannot override this row; a parent owns it. */
    parentLocked: boolean("parent_locked").notNull().default(false),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("notification_preferences_owner_event_unique").on(table.ownerKey),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    index("notification_preferences_user_idx").on(table.userId),
    index("notification_preferences_child_idx").on(table.childId),
  ],
);

/**
 * Idempotency log for published-content dispatch.
 *
 * The unique `eventKey` guarantees that a retried publish (double click,
 * webhook retry, serverless re-run) never re-creates inbox rows or re-sends
 * pushes to the same families.
 */
export const notificationEvents = mysqlTable(
  "notification_events",
  {
    eventKey: varchar("event_key", { length: 160 }).notNull().primaryKey(),
    kind: varchar("kind", { length: 20 }).notNull(),
    parentCount: int("parent_count").notNull().default(0),
    childCount: int("child_count").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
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
 * Client and edge telemetry plus coarse public-site funnel events. No cookies,
 * tokens, emails or free text from learning activity are stored.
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
