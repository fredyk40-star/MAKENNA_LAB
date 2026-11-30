import { boolean, date, foreignKey, index, int, json, mysqlTable, text, timestamp, unique, varchar } from "drizzle-orm/mysql-core";

import { classes } from "./curriculum";
import { users } from "./identity";

/**
 * PARENT AND CHILD DOMAIN
 *
 * Links parent accounts to the children they supervise, together with the
 * consent and preference records that govern the parent-child learning pair.
 */

export const parentProfiles = mysqlTable(
  "parent_profiles",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    fullName: varchar("full_name", { length: 120 }).notNull(),
    relationshipCode: varchar("relationship_code", { length: 50 }).notNull().default("parent"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("parent_profiles_user_id_unique").on(table.userId),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

export const children = mysqlTable(
  "children",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    parentId: varchar("parent_id", { length: 36 }).notNull(),
    firstName: varchar("first_name", { length: 80 }).notNull(),
    lastName: varchar("last_name", { length: 80 }),
    dateOfBirth: date("date_of_birth", { mode: "string" }).notNull(),
    ageYears: int("age_years").notNull(),
    ageGroupCode: varchar("age_group_code", { length: 40 }).notNull(),
    /** Optional gender captured for developer-provisioned child accounts. */
    gender: varchar("gender", { length: 20 }),
    /** Optional link to the seeded class taxonomy, used by the teacher portal. */
    classId: varchar("class_id", { length: 36 }),
    schoolClass: varchar("school_class", { length: 80 }).notNull(),
    learningInterests: text("learning_interests"),
    avatarId: varchar("avatar_id", { length: 30 }).notNull().default("emerald"),
    avatarColor: varchar("avatar_color", { length: 20 }),
    status: varchar("status", { length: 20 }).notNull().default("active"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.parentId], foreignColumns: [parentProfiles.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ name: "children_class_id_fk", columns: [table.classId], foreignColumns: [classes.id] }).onDelete("set null").onUpdate("cascade"),
    index("children_parent_id_idx").on(table.parentId),
    index("children_class_id_idx").on(table.classId),
  ],
);

/**
 * Child login credentials and parent-controlled access settings.
 *
 * Only the Argon2id PIN hash is stored; raw PINs never reach the database or
 * any API response. Usernames are globally unique and generated server-side.
 */
export const childCredentials = mysqlTable(
  "child_credentials",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    username: varchar("username", { length: 40 }).notNull(),
    pinHash: varchar("pin_hash", { length: 255 }).notNull(),
    pinUpdatedAt: timestamp("pin_updated_at", { mode: "date" }).notNull().defaultNow(),
    failedPinAttempts: int("failed_pin_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until", { mode: "date" }),
    aiTutorEnabled: boolean("ai_tutor_enabled").notNull().default(false),
    lessonsEnabled: boolean("lessons_enabled").notNull().default(true),
    quizzesEnabled: boolean("quizzes_enabled").notNull().default(true),
    gamesEnabled: boolean("games_enabled").notNull().default(true),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("child_credentials_child_id_unique").on(table.childId),
    unique("child_credentials_username_unique").on(table.username),
    foreignKey({ name: "child_credentials_child_id_fk", columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    index("child_credentials_username_idx").on(table.username),
  ],
);

/**
 * Student sessions are deliberately separate from parent `sessions`: children
 * are not `users`, and the two portal sessions must be able to coexist in the
 * same browser without either credential granting access to the other.
 */
export const childSessions = mysqlTable(
  "child_sessions",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("child_sessions_token_hash_unique").on(table.tokenHash),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    index("child_sessions_child_id_idx").on(table.childId),
  ],
);

export const parentConsents = mysqlTable(
  "parent_consents",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    parentId: varchar("parent_id", { length: 36 }).notNull(),
    consentVersion: varchar("consent_version", { length: 20 }).notNull(),
    status: varchar("status", { length: 20 }).notNull().default("pending"),
    /** Versioned purposes accepted by the parent when consent was granted. */
    purposes: json("purposes").$type<string[]>(),
    /** Hash of the privacy notice text shown at grant time. */
    policyHash: varchar("policy_hash", { length: 64 }),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: text("user_agent"),
    grantedAt: timestamp("granted_at", { mode: "date" }),
    revokedAt: timestamp("revoked_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("parent_consents_child_version_unique").on(table.childId, table.consentVersion),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.parentId], foreignColumns: [parentProfiles.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

export const childPreferences = mysqlTable(
  "child_preferences",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    key: varchar("key", { length: 100 }).notNull(),
    value: text("value").notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("child_preferences_child_key_unique").on(table.childId, table.key),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

export const childSettings = mysqlTable(
  "child_settings",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    key: varchar("key", { length: 100 }).notNull(),
    value: text("value").notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("child_settings_child_key_unique").on(table.childId, table.key),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);
