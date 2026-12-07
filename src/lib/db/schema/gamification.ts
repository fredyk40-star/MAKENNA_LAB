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
    instructions: text("instructions"),
    config: json("config"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("games_code_unique").on(table.code),
    index("games_active_age_order_idx").on(table.isActive, table.minAge, table.maxAge, table.displayOrder),
    index("games_type_active_idx").on(table.gameType, table.isActive),
  ],
);

/**
 * Developer-authored question bank for a game. When a game has active rows
 * here they replace its generated content, but the answers still live on the
 * server: sessions copy the playable fields into their payload and only the
 * grader reads `answer`.
 */
export const gameQuestions = mysqlTable(
  "game_questions",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    gameId: varchar("game_id", { length: 36 }).notNull(),
    position: int("position").notNull().default(0),
    prompt: text("prompt").notNull(),
    passage: text("passage"),
    image: varchar("image", { length: 120 }),
    choices: json("choices"),
    buckets: json("buckets"),
    ordered: boolean("ordered").notNull().default(false),
    answer: json("answer").notNull(),
    pairId: varchar("pair_id", { length: 60 }),
    explanation: text("explanation"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.gameId], foreignColumns: [games.id] }).onDelete("cascade").onUpdate("cascade"),
    index("game_questions_game_idx").on(table.gameId, table.isActive, table.position),
  ],
);

/**
 * A server-authored game session. The generated payload and expected answers
 * stay on the server; the browser only submits its answers. Score and rewards
 * are always recalculated here so a client cannot post an invented score.
 */
export const gameSessions = mysqlTable(
  "game_sessions",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    gameId: varchar("game_id", { length: 36 }).notNull(),
    childId: varchar("child_id", { length: 36 }).notNull(),
    clientSessionId: varchar("client_session_id", { length: 100 }).notNull(),
    payload: json("payload"),
    score: int("score").notNull().default(0),
    correctCount: int("correct_count").notNull().default(0),
    totalCount: int("total_count").notNull().default(0),
    durationSeconds: int("duration_seconds").notNull().default(0),
    xpAwarded: int("xp_awarded").notNull().default(0),
    starsAwarded: int("stars_awarded").notNull().default(0),
    resultData: json("result_data"),
    status: varchar("status", { length: 20 }).notNull().default("in_progress"),
    completedAt: timestamp("completed_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.gameId], foreignColumns: [games.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    unique("game_sessions_idempotency_unique").on(table.childId, table.gameId, table.clientSessionId),
    index("game_sessions_child_idx").on(table.childId, table.createdAt),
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
    criteria: json("criteria").$type<Record<string, unknown>>(),
    rewardXp: int("reward_xp").notNull().default(0),
    rewardStars: int("reward_stars").notNull().default(1),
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
    referenceKey: varchar("reference_key", { length: 140 }),
    balanceAfter: int("balance_after"),
    previousHash: varchar("previous_hash", { length: 64 }),
    entryHash: varchar("entry_hash", { length: 64 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    index("xp_transactions_child_id_idx").on(table.childId),
    unique("xp_transactions_reference_key_unique").on(table.referenceKey),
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
    templateId: varchar("template_id", { length: 36 }),
    referenceKey: varchar("reference_key", { length: 140 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("certificates_code_unique").on(table.code),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    unique("certificates_reference_key_unique").on(table.referenceKey),
  ],
);

/** Developer-configurable XP and star rules. Every reward is issued from these rules. */
export const rewardRules = mysqlTable(
  "reward_rules",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 60 }).notNull(),
    actionKey: varchar("action_key", { length: 60 }).notNull(),
    description: text("description"),
    xpAmount: int("xp_amount").notNull().default(0),
    starsAmount: int("stars_amount").notNull().default(0),
    maxPerDay: int("max_per_day").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("reward_rules_code_unique").on(table.code),
    unique("reward_rules_action_unique").on(table.actionKey),
  ],
);

/** Admin-authored badges with server-evaluated criteria. */
export const badges = mysqlTable(
  "badges",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 60 }).notNull(),
    title: varchar("title", { length: 150 }).notNull(),
    description: text("description"),
    iconName: varchar("icon_name", { length: 60 }),
    criteria: json("criteria"),
    rewardXp: int("reward_xp").notNull().default(0),
    rewardStars: int("reward_stars").notNull().default(0),
    minAge: int("min_age").notNull().default(5),
    maxAge: int("max_age").notNull().default(15),
    displayOrder: int("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("badges_code_unique").on(table.code),
  ],
);

export const studentBadges = mysqlTable(
  "student_badges",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    badgeId: varchar("badge_id", { length: 36 }).notNull(),
    evidence: json("evidence"),
    unlockedAt: timestamp("unlocked_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("student_badges_child_badge_unique").on(table.childId, table.badgeId),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.badgeId], foreignColumns: [badges.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

/** Server-maintained learning streak with a single row per child. */
export const studentStreaks = mysqlTable(
  "student_streaks",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    currentStreak: int("current_streak").notNull().default(0),
    longestStreak: int("longest_streak").notNull().default(0),
    lastActivityDate: varchar("last_activity_date", { length: 10 }),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("student_streaks_child_unique").on(table.childId),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

/** One reward claim per challenge per calendar day, enforced by a unique key. */
export const dailyChallengeClaims = mysqlTable(
  "daily_challenge_claims",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    challengeId: varchar("challenge_id", { length: 36 }).notNull(),
    claimDate: varchar("claim_date", { length: 10 }).notNull(),
    xpAwarded: int("xp_awarded").notNull().default(0),
    starsAwarded: int("stars_awarded").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("daily_challenge_claims_unique").on(table.childId, table.challengeId, table.claimDate),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

export const dailyLearningActivities = mysqlTable(
  "daily_learning_activities",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 80 }).notNull(),
    world: varchar("world", { length: 40 }).notNull(),
    title: varchar("title", { length: 150 }).notNull(),
    description: text("description").notNull(),
    href: varchar("href", { length: 500 }).notNull(),
    minAge: int("min_age").notNull().default(5),
    maxAge: int("max_age").notNull().default(15),
    source: varchar("source", { length: 20 }).notNull().default("curated"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("daily_learning_activities_code_unique").on(table.code),
    index("daily_learning_activities_world_active_idx").on(table.world, table.isActive),
  ],
);

export const childDailyLearningAssignments = mysqlTable(
  "child_daily_learning_assignments",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    activityId: varchar("activity_id", { length: 36 }).notNull(),
    assignedDate: varchar("assigned_date", { length: 10 }).notNull(),
    completedAt: timestamp("completed_at", { mode: "date" }),
    notificationSentAt: timestamp("notification_sent_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("child_daily_learning_date_unique").on(table.childId, table.assignedDate),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ name: "child_daily_learning_activity_fk", columns: [table.activityId], foreignColumns: [dailyLearningActivities.id] }).onDelete("cascade").onUpdate("cascade"),
    index("child_daily_learning_activity_idx").on(table.childId, table.activityId),
  ],
);

/** Developer-authored certificate templates with server-evaluated criteria. */
export const certificateTemplates = mysqlTable(
  "certificate_templates",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 60 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description"),
    criteria: json("criteria"),
    isActive: boolean("is_active").notNull().default(true),
    displayOrder: int("display_order").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("certificate_templates_code_unique").on(table.code),
  ],
);
