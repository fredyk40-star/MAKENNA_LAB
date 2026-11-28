import { foreignKey, index, int, json, longtext, mysqlTable, text, timestamp, unique, varchar } from "drizzle-orm/mysql-core";

import { roles, users } from "./identity";

/**
 * DEVELOPER ADMINISTRATION DOMAIN
 *
 * Super-admin MFA, one-time setup links, permission catalogues and uploaded
 * lesson resources. Secrets are never stored in plaintext: MFA secrets are
 * encrypted, recovery/setup/challenge tokens are SHA-256 hashes.
 */
export const superAdminMfa = mysqlTable(
  "super_admin_mfa",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    secretCiphertext: text("secret_ciphertext").notNull(),
    recoveryCodes: json("recovery_codes").$type<string[]>(),
    enrolledAt: timestamp("enrolled_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    unique("super_admin_mfa_user_id_unique").on(table.userId),
  ],
);

export const authMfaChallenges = mysqlTable(
  "auth_mfa_challenges",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    purpose: varchar("purpose", { length: 20 }).notNull().default("login"),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
    consumedAt: timestamp("consumed_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    unique("auth_mfa_challenges_token_hash_unique").on(table.tokenHash),
    index("auth_mfa_challenges_user_id_idx").on(table.userId),
  ],
);

export const adminSetupTokens = mysqlTable(
  "admin_setup_tokens",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
    usedAt: timestamp("used_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    unique("admin_setup_tokens_token_hash_unique").on(table.tokenHash),
    index("admin_setup_tokens_user_id_idx").on(table.userId),
  ],
);

export const permissionDefinitions = mysqlTable(
  "permission_definitions",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 100 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [unique("permission_definitions_code_unique").on(table.code)],
);

export const rolePermissions = mysqlTable(
  "role_permissions",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    roleId: varchar("role_id", { length: 36 }).notNull(),
    permissionCode: varchar("permission_code", { length: 100 }).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.roleId], foreignColumns: [roles.id] }).onDelete("cascade").onUpdate("cascade"),
    unique("role_permissions_unique").on(table.roleId, table.permissionCode),
    index("role_permissions_role_id_idx").on(table.roleId),
  ],
);

export const resourceAssets = mysqlTable(
  "resource_assets",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    fileName: varchar("file_name", { length: 200 }).notNull(),
    mimeType: varchar("mime_type", { length: 120 }).notNull(),
    sizeBytes: int("size_bytes").notNull(),
    contentBase64: longtext("content_base64").notNull(),
    blobUrl: varchar("blob_url", { length: 1000 }),
    createdBy: varchar("created_by", { length: 36 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
);
