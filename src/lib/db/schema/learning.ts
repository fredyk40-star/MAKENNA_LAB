import { boolean, foreignKey, index, int, json, mysqlTable, text, timestamp, unique, varchar } from "drizzle-orm/mysql-core";

import { children } from "./parent-child";
import {
  classes,
  curricula,
  curriculumIndicators,
  curriculumSubjects,
  learningObjectives,
  strands,
  subStrands,
  subjects,
  contentStandards,
} from "./curriculum";

/**
 * LEARNING DOMAIN
 *
 * Lessons, curriculum mappings, progress tracking and reviews. Content is
 * versioned through its curriculum, and age groups remain separate from the
 * school class taxonomy.
 */

/**
 * Optional per-language lesson copy. Any missing field falls back to the
 * English source content, so a partial translation is always safe to publish.
 */
export type LessonTranslations = Record<
  string,
  {
    title?: string;
    description?: string | null;
    sections?: Record<string, { title?: string; content?: string | null }>;
  }
>;

export const lessons = mysqlTable(
  "lessons",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    subjectId: varchar("subject_id", { length: 36 }).notNull(),
    code: varchar("code", { length: 60 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description"),
    translations: json("translations").$type<LessonTranslations>(),
    difficulty: int("difficulty").notNull().default(1),
    estimatedMinutes: int("estimated_minutes").notNull().default(15),
    isPublished: boolean("is_published").notNull().default(false),
    sortOrder: int("sort_order").notNull().default(0),
    minAge: int("min_age").notNull().default(5),
    maxAge: int("max_age").notNull().default(15),
    xpReward: int("xp_reward").notNull().default(20),
    status: varchar("status", { length: 20 }).notNull().default("draft"),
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
    index("lessons_status_idx").on(table.status),
  ],
);

/** A lesson can target several school classes without conflating age and class. */
export const lessonClasses = mysqlTable(
  "lesson_classes",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    lessonId: varchar("lesson_id", { length: 36 }).notNull(),
    classId: varchar("class_id", { length: 36 }).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("lesson_classes_unique").on(table.lessonId, table.classId),
    foreignKey({ columns: [table.lessonId], foreignColumns: [lessons.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.classId], foreignColumns: [classes.id] }).onDelete("cascade").onUpdate("cascade"),
    index("lesson_classes_class_idx").on(table.classId),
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
    examples: text("examples"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.lessonId], foreignColumns: [lessons.id] }).onDelete("cascade").onUpdate("cascade"),
    index("lesson_sections_lesson_idx").on(table.lessonId),
  ],
);

/** Images, audio, video, PDFs and other supporting files attached to a section. */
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

export const lessonExercises = mysqlTable(
  "lesson_exercises",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    lessonId: varchar("lesson_id", { length: 36 }).notNull(),
    sectionId: varchar("section_id", { length: 36 }),
    position: int("position").notNull(),
    prompt: text("prompt").notNull(),
    expectedAnswer: text("expected_answer"),
    options: json("options").$type<string[]>(),
    exerciseType: varchar("exercise_type", { length: 20 }).notNull().default("single"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.lessonId], foreignColumns: [lessons.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.sectionId], foreignColumns: [lessonSections.id] }).onDelete("set null").onUpdate("cascade"),
    index("lesson_exercises_lesson_idx").on(table.lessonId),
  ],
);

/** Learning objectives written for a lesson, optionally linked to a curriculum objective. */
export const lessonObjectives = mysqlTable(
  "lesson_objectives",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    lessonId: varchar("lesson_id", { length: 36 }).notNull(),
    curriculumIndicatorId: varchar("curriculum_indicator_id", { length: 36 }),
    learningObjectiveId: varchar("learning_objective_id", { length: 36 }),
    position: int("position").notNull(),
    description: text("description").notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.lessonId], foreignColumns: [lessons.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ name: "lesson_objectives_indicator_fk", columns: [table.curriculumIndicatorId], foreignColumns: [curriculumIndicators.id] }).onDelete("set null").onUpdate("cascade"),
    foreignKey({ name: "lesson_objectives_objective_fk", columns: [table.learningObjectiveId], foreignColumns: [learningObjectives.id] }).onDelete("set null").onUpdate("cascade"),
    index("lesson_objectives_lesson_idx").on(table.lessonId),
  ],
);

/** Full curriculum mapping retained by lesson, from curriculum down to objective. */
export const lessonCurriculumMappings = mysqlTable(
  "lesson_curriculum_mappings",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    lessonId: varchar("lesson_id", { length: 36 }).notNull(),
    curriculumId: varchar("curriculum_id", { length: 36 }).notNull(),
    curriculumSubjectId: varchar("curriculum_subject_id", { length: 36 }).notNull(),
    strandId: varchar("strand_id", { length: 36 }),
    subStrandId: varchar("sub_strand_id", { length: 36 }),
    contentStandardId: varchar("content_standard_id", { length: 36 }),
    curriculumIndicatorId: varchar("curriculum_indicator_id", { length: 36 }),
    learningObjectiveId: varchar("learning_objective_id", { length: 36 }),
    sourceReference: text("source_reference"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ name: "lesson_cm_lesson_fk", columns: [table.lessonId], foreignColumns: [lessons.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ name: "lesson_cm_curriculum_fk", columns: [table.curriculumId], foreignColumns: [curricula.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ name: "lesson_cm_subject_fk", columns: [table.curriculumSubjectId], foreignColumns: [curriculumSubjects.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ name: "lesson_cm_strand_fk", columns: [table.strandId], foreignColumns: [strands.id] }).onDelete("set null").onUpdate("cascade"),
    foreignKey({ name: "lesson_cm_substrand_fk", columns: [table.subStrandId], foreignColumns: [subStrands.id] }).onDelete("set null").onUpdate("cascade"),
    foreignKey({ name: "lesson_cm_standard_fk", columns: [table.contentStandardId], foreignColumns: [contentStandards.id] }).onDelete("set null").onUpdate("cascade"),
    foreignKey({ name: "lesson_cm_indicator_fk", columns: [table.curriculumIndicatorId], foreignColumns: [curriculumIndicators.id] }).onDelete("set null").onUpdate("cascade"),
    foreignKey({ name: "lesson_cm_objective_fk", columns: [table.learningObjectiveId], foreignColumns: [learningObjectives.id] }).onDelete("set null").onUpdate("cascade"),
    index("lesson_curriculum_mappings_lesson_idx").on(table.lessonId),
  ],
);

/** Legacy compatibility mapping used by quizzes and older catalog records. */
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
