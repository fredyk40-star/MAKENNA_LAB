import { randomUUID } from "node:crypto";

import { boolean, index, int, json, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

export const vocabularyWords = mysqlTable(
  "vocabulary_words",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    word: varchar("word", { length: 120 }).notNull(),
    normalizedWord: varchar("normalized_word", { length: 120 }).notNull(),
    partOfSpeech: varchar("part_of_speech", { length: 40 }),
    definition: text("definition").notNull(),
    exampleSentence: text("example_sentence"),
    pronunciation: varchar("pronunciation", { length: 120 }),
    usageTip: text("usage_tip"),
    synonyms: json("synonyms").$type<string[]>(),
    category: varchar("category", { length: 60 }),
    difficultyLevel: int("difficulty_level").notNull().default(1),
    emoji: varchar("emoji", { length: 16 }),
    imageUrl: varchar("image_url", { length: 500 }),
    audioUrl: varchar("audio_url", { length: 500 }),
    source: varchar("source", { length: 80 }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (table) => [
    uniqueIndex("vocabulary_words_word_pos_uq").on(table.normalizedWord, table.partOfSpeech),
    index("vocabulary_words_active_idx").on(table.isActive),
    index("vocabulary_words_difficulty_idx").on(table.difficultyLevel),
    index("vocabulary_words_category_idx").on(table.category),
  ],
);

export const vocabularyProgress = mysqlTable(
  "vocabulary_progress",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    wordId: varchar("word_id", { length: 36 }).notNull(),
    status: varchar("status", { length: 20 }).notNull().default("learned"), // learned|saved
    learnedAt: timestamp("learned_at").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (table) => [
    uniqueIndex("vocabulary_progress_child_word_uq").on(table.childId, table.wordId),
    index("vocabulary_progress_child_idx").on(table.childId),
    index("vocabulary_progress_word_idx").on(table.wordId),
  ],
);
