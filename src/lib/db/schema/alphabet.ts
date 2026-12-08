import { int, varchar, text, timestamp, mysqlTable, unique, foreignKey, index } from "drizzle-orm/mysql-core";
import { children } from "./parent-child";

/**
 * Alphabet letters (A‑Z).
 * Each row stores the uppercase & lowercase forms, name, sound IPA, and a
 * JSON array of example word IDs (see `letter_examples`).
 */
export const letters = mysqlTable(
  "letters",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    // Optional curriculum linkage (e.g. language-literacy) for analytics/filtering.
    curriculumSubjectId: varchar("curriculum_subject_id", { length: 36 }),
    uppercase: varchar("uppercase", { length: 1 }).notNull(),
    lowercase: varchar("lowercase", { length: 1 }).notNull(),
    name: varchar("name", { length: 60 }).notNull(),
    ipa: varchar("ipa", { length: 30 }).notNull(),
    sortOrder: int("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    unique("letters_code_unique").on(t.uppercase, t.lowercase),
    index("letters_sort_idx").on(t.sortOrder),
    index("letters_curriculum_subject_idx").on(t.curriculumSubjectId),
  ]
);

/**
 * Example words associated with a letter.
 * `letterId` references `letters.id`.
 */
export const letterExamples = mysqlTable(
  "letter_examples",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    letterId: varchar("letter_id", { length: 36 }).notNull(),
    word: varchar("word", { length: 60 }).notNull(),
    description: text("description"),
    imageUrl: varchar("image_url", { length: 255 }),
    audioUrl: varchar("audio_url", { length: 255 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.letterId], foreignColumns: [letters.id] }).onDelete("cascade").onUpdate("cascade"),
    index("letter_examples_letter_idx").on(t.letterId),
  ]
);

/**
 * Child‑specific learning progress for a particular letter.
 */
export const learningProgress = mysqlTable(
  "learning_progress",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    letterId: varchar("letter_id", { length: 36 }).notNull(),
    // Bitmask or enum of completed activities (e.g., 1=learned,2=traced,4=game)
    completedFlags: int("completed_flags").notNull().default(0),
    pointsEarned: int("points_earned").notNull().default(0),
    lastActivityAt: timestamp("last_activity_at", { mode: "date" }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [t.letterId], foreignColumns: [letters.id] }).onDelete("cascade").onUpdate("cascade"),
    index("lp_child_letter_idx").on(t.childId, t.letterId),
  ]
);

/**
 * Rewards / badges earned by a child.
 */
export const childRewards = mysqlTable(
  "child_rewards",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    rewardKey: varchar("reward_key", { length: 60 }).notNull(), // e.g., "first_letter", "phonics_star"
    earnedAt: timestamp("earned_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    unique("child_reward_unique").on(t.childId, t.rewardKey),
    index("cr_child_idx").on(t.childId),
  ]
);
