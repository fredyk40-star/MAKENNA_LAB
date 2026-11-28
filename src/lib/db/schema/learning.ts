import { boolean, foreignKey, index, int, mysqlTable, text, timestamp, unique, varchar } from "drizzle-orm/mysql-core";

import { children } from "./parent-child";
import { curriculumSubjects, subjects } from "./curriculum";

/**
 * LEARNING DOMAIN
 *
 * Lessons, curriculum mappings, progress tracking and reviews.
 */

export const lessons = mysqlTable(
  "lessons",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    subjectId: varchar("subject_id", { length: 36 }).notNull(),
    code: varchar("code", { length: 60 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description"),
    difficulty: int("difficulty").notNull().default(1),
    estimatedMinutes: int("estimated_minutes").notNull().default(15),
    isPublished: boolean("is_published").notNull().default(true),
    sortOrder: int("sort_order").notNull().default(0),
    minAge: int("min_age").notNull().default(5),
    maxAge: int("max_age").notNull().default(15),
    xpReward: int("xp_reward").notNull().default(20),
    status: varchar("status", { length: 20 }).notNull().default("published"),
    submittedAt: timestamp("submitted_at", { mode: "date" }),
    reviewedAt: timestamp("reviewed_at", { mode: "date" }),
    reviewedBy: varchar("reviewed_by", { length: 36 }),
    archivedAt: timestamp("archived_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("lessons_subject_code_unique").on(table.subjectId, table.code),
    foreignKey({ columns: [table.subjectId], foreignColumns: [subjects.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

export const lessonSections = mysqlTable(
  "lesson_sections",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    lessonId: varchar("lesson_id", { length: 36 }).notNull(),
    position: int("position").notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    content: text("content"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.lessonId], foreignColumns: [lessons.id] }).onDelete("cascade").onUpdate("cascade"),
    index("lesson_sections_lesson_idx").on(table.lessonId),
  ],
);

export const lessonResources = mysqlTable(
  "lesson_resources",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    lessonSectionId: varchar("lesson_section_id", { length: 36 }).notNull(),
    type: varchar("type", { length: 30 }).notNull(),
    url: text("url").notNull(),
    title: varchar("title", { length: 200 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.lessonSectionId], foreignColumns: [lessonSections.id] }).onDelete("cascade").onUpdate("cascade"),
    index("lesson_resources_section_idx").on(table.lessonSectionId),
  ],
);

export const lessonCurriculumMap = mysqlTable(
  "lesson_curriculum_map",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    lessonId: varchar("lesson_id", { length: 36 }).notNull(),
    curriculumSubjectId: varchar("curriculum_subject_id", { length: 36 }).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("lesson_curriculum_map_unique").on(table.lessonId, table.curriculumSubjectId),
    foreignKey({ columns: [table.lessonId], foreignColumns: [lessons.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ name: "lesson_curriculum_map_cs_fk", columns: [table.curriculumSubjectId], foreignColumns: [curriculumSubjects.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

export const lessonProgress = mysqlTable(
  "lesson_progress",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    lessonId: varchar("lesson_id", { length: 36 }).notNull(),
    status: varchar("status", { length: 20 }).notNull().default("not_started"),
    progressPercent: int("progress_percent").notNull().default(0),
    startedAt: timestamp("started_at", { mode: "date" }),
    completedAt: timestamp("completed_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("lesson_progress_child_lesson_unique").on(table.childId, table.lessonId),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.lessonId], foreignColumns: [lessons.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

export const lessonReviews = mysqlTable(
  "lesson_reviews",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    lessonId: varchar("lesson_id", { length: 36 }).notNull(),
    rating: int("rating").notNull(),
    comment: text("comment"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.lessonId], foreignColumns: [lessons.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);
