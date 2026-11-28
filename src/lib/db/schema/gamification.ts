import { boolean, foreignKey, index, int, json, mysqlTable, text, timestamp, unique, varchar } from "drizzle-orm/mysql-core";

import { children } from "./parent-child";

/**
 * GAMES AND REWARDS DOMAIN
 *
 * Game sessions, scores, achievements, XP transactions, levels and certificates.
 */

export const games = mysqlTable(
  "games",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 60 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description"),
    rewardXp: int("reward_xp").notNull().default(10),
    gameType: varchar("game_type", { length: 40 }).notNull().default("practice"),
    minAge: int("min_age").notNull().default(5),
    maxAge: int("max_age").notNull().default(15),
    displayOrder: int("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("games_code_unique").on(table.code),
  ],
);

export const gameScores = mysqlTable(
  "game_scores",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    gameId: varchar("game_id", { length: 36 }).notNull(),
    childId: varchar("child_id", { length: 36 }).notNull(),
    score: int("score").notNull().default(0),
    xpAwarded: int("xp_awarded").notNull().default(0),
    playedAt: timestamp("played_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.gameId], foreignColumns: [games.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    index("game_scores_child_id_idx").on(table.childId),
  ],
);

export const achievements = mysqlTable(
  "achievements",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 60 }).notNull(),
    title: varchar("title", { length: 150 }).notNull(),
    description: text("description"),
    iconName: varchar("icon_name", { length: 60 }),
    minAge: int("min_age").notNull().default(5),
    maxAge: int("max_age").notNull().default(15),
    displayOrder: int("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("achievements_code_unique").on(table.code),
  ],
);

export const studentAchievements = mysqlTable(
  "student_achievements",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    achievementId: varchar("achievement_id", { length: 36 }).notNull(),
    unlockedAt: timestamp("unlocked_at", { mode: "date" }).notNull().defaultNow(),
    evidence: json("evidence"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("student_achievements_child_achievement_unique").on(table.childId, table.achievementId),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.achievementId], foreignColumns: [achievements.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

export const xpTransactions = mysqlTable(
  "xp_transactions",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    amount: int("amount").notNull(),
    reason: varchar("reason", { length: 100 }).notNull(),
    referenceType: varchar("reference_type", { length: 40 }),
    referenceId: varchar("reference_id", { length: 80 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    index("xp_transactions_child_id_idx").on(table.childId),
  ],
);

export const studentLevels = mysqlTable(
  "student_levels",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    level: int("level").notNull().default(1),
    xpTotal: int("xp_total").notNull().default(0),
    xpToNext: int("xp_to_next").notNull().default(100),
    stars: int("stars").notNull().default(0),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("student_levels_child_unique").on(table.childId),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

/**
 * Daily challenges are catalogued in the database and evaluated from the
 * child's real lesson, quiz and game activity. No progress values are stored
 * until the child completes the underlying activity.
 */
export const dailyChallenges = mysqlTable(
  "daily_challenges",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 60 }).notNull(),
    ageGroupCode: varchar("age_group_code", { length: 40 }).notNull(),
    title: varchar("title", { length: 150 }).notNull(),
    description: text("description").notNull(),
    type: varchar("type", { length: 30 }).notNull(),
    targetValue: int("target_value").notNull().default(1),
    rewardXp: int("reward_xp").notNull().default(15),
    rewardStars: int("reward_stars").notNull().default(1),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("daily_challenges_code_unique").on(table.code),
    index("daily_challenges_age_group_idx").on(table.ageGroupCode),
  ],
);

export const certificates = mysqlTable(
  "certificates",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    code: varchar("code", { length: 80 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    issuedAt: timestamp("issued_at", { mode: "date" }).notNull(),
    metadata: json("metadata"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("certificates_code_unique").on(table.code),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);
