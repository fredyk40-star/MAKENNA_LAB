import { bigint, boolean, foreignKey, index, int, mysqlTable, text, timestamp, unique, varchar } from "drizzle-orm/mysql-core";

/**
 * IDENTITY DOMAIN
 *
 * Core account, authentication and authorization tables.
 *
 * Security rules enforced here:
 * - Passwords are stored only as Argon2id hashes (`password_hash`).
 * - Child PINs are stored only as hashes (`pin_hash`).
 * - Session tokens are stored only as SHA-256 hashes (`token_hash`).
 * - Reset / verification tokens are stored only as SHA-256 hashes.
 * - All timestamps are stored as UTC.
 */

export const users = mysqlTable(
  "users",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    email: varchar("email", { length: 255 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    pinHash: varchar("pin_hash", { length: 255 }),
    fullName: varchar("full_name", { length: 120 }),
    status: varchar("status", { length: 20 }).notNull().default("pending"),
    emailVerifiedAt: timestamp("email_verified_at", { mode: "date" }),
    lastLoginAt: timestamp("last_login_at", { mode: "date" }),
    /** Increment to invalidate every parent and child session at once. */
    tokenVersion: int("token_version").notNull().default(0),
    /** Highest accepted TOTP counter, used to prevent replay within the step window. */
    totpCounter: bigint("totp_counter", { mode: "number" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("users_email_unique").on(table.email),
    index("users_email_idx").on(table.email),
  ],
);

export const roles = mysqlTable(
  "roles",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 50 }).notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("roles_code_unique").on(table.code),
  ],
);

export const userRoles = mysqlTable(
  "user_roles",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    roleId: varchar("role_id", { length: 36 }).notNull(),
    assignedAt: timestamp("assigned_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("user_roles_user_role_unique").on(table.userId, table.roleId),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.roleId], foreignColumns: [roles.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

export const sessions = mysqlTable(
  "sessions",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { mode: "date" }),
    mfaVerifiedAt: timestamp("mfa_verified_at", { mode: "date" }),
    /** Copy of users.token_version issued with this session. */
    tokenVersion: int("token_version").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("sessions_token_hash_unique").on(table.tokenHash),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    index("sessions_user_id_idx").on(table.userId),
  ],
);

export const emailVerifications = mysqlTable(
  "email_verifications",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
    verifiedAt: timestamp("verified_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("email_verifications_token_hash_unique").on(table.tokenHash),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    index("email_verifications_user_id_idx").on(table.userId),
  ],
);

export const passwordResets = mysqlTable(
  "password_resets",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
    usedAt: timestamp("used_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("password_resets_token_hash_unique").on(table.tokenHash),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    index("password_resets_user_id_idx").on(table.userId),
  ],
);

export const loginAttempts = mysqlTable(
  "login_attempts",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    email: varchar("email", { length: 255 }).notNull(),
    ipAddress: varchar("ip_address", { length: 45 }).notNull(),
    userAgent: text("user_agent"),
    success: boolean("success").notNull().default(false),
    attemptedAt: timestamp("attempted_at", { mode: "date" }).notNull().defaultNow(),
    lockedUntil: timestamp("locked_until", { mode: "date" }),
  },
  (table) => [
    index("login_attempts_email_time_idx").on(table.email, table.attemptedAt),
  ],
);

export const adminPermissions = mysqlTable(
  "admin_permissions",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    adminUserId: varchar("admin_user_id", { length: 36 }).notNull(),
    permissionCode: varchar("permission_code", { length: 100 }).notNull(),
    grantedAt: timestamp("granted_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("admin_permissions_unique").on(table.adminUserId, table.permissionCode),
    foreignKey({ columns: [table.adminUserId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);
