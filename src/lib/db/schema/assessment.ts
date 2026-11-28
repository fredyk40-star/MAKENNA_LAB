import { boolean, double, foreignKey, index, int, mysqlTable, text, timestamp, unique, varchar } from "drizzle-orm/mysql-core";

import { children } from "./parent-child";
import { curriculumSubjects } from "./curriculum";

/**
 * ASSESSMENT DOMAIN
 *
 * Quizzes, questions, options, attempts and student answers.
 */

export const quizzes = mysqlTable(
  "quizzes",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    curriculumSubjectId: varchar("curriculum_subject_id", { length: 36 }).notNull(),
    code: varchar("code", { length: 60 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description"),
    difficulty: int("difficulty").notNull().default(1),
    timeLimitSeconds: int("time_limit_seconds"),
    passingScore: double("passing_score").notNull().default(60),
    isPublished: boolean("is_published").notNull().default(true),
    sortOrder: int("sort_order").notNull().default(0),
    minAge: int("min_age").notNull().default(5),
    maxAge: int("max_age").notNull().default(15),
    xpReward: int("xp_reward").notNull().default(30),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("quizzes_subject_code_unique").on(table.curriculumSubjectId, table.code),
    foreignKey({ columns: [table.curriculumSubjectId], foreignColumns: [curriculumSubjects.id] }).onDelete("cascade").onUpdate("cascade"),
  ],
);

export const questions = mysqlTable(
  "questions",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    quizId: varchar("quiz_id", { length: 36 }).notNull(),
    position: int("position").notNull(),
    prompt: text("prompt").notNull(),
    explanation: text("explanation"),
    questionType: varchar("question_type", { length: 30 }).notNull().default("mcq"),
    marks: int("marks").notNull().default(1),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.quizId], foreignColumns: [quizzes.id] }).onDelete("cascade").onUpdate("cascade"),
    unique("questions_quiz_position_unique").on(table.quizId, table.position),
  ],
);

export const questionOptions = mysqlTable(
  "question_options",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    questionId: varchar("question_id", { length: 36 }).notNull(),
    position: int("position").notNull(),
    content: text("content").notNull(),
    isCorrect: boolean("is_correct").notNull().default(false),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.questionId], foreignColumns: [questions.id] }).onDelete("cascade").onUpdate("cascade"),
    index("question_options_question_idx").on(table.questionId),
  ],
);

export const quizAttempts = mysqlTable(
  "quiz_attempts",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    quizId: varchar("quiz_id", { length: 36 }).notNull(),
    childId: varchar("child_id", { length: 36 }).notNull(),
    status: varchar("status", { length: 20 }).notNull().default("in_progress"),
    score: double("score").notNull().default(0),
    startedAt: timestamp("started_at", { mode: "date" }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.quizId], foreignColumns: [quizzes.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    index("quiz_attempts_child_quiz_idx").on(table.childId, table.quizId),
  ],
);

export const studentAnswers = mysqlTable(
  "student_answers",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    quizAttemptId: varchar("quiz_attempt_id", { length: 36 }).notNull(),
    questionId: varchar("question_id", { length: 36 }).notNull(),
    selectedOptionId: varchar("selected_option_id", { length: 36 }),
    isCorrect: boolean("is_correct").notNull().default(false),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.quizAttemptId], foreignColumns: [quizAttempts.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.questionId], foreignColumns: [questions.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.selectedOptionId], foreignColumns: [questionOptions.id] }).onDelete("set null").onUpdate("cascade"),
    index("student_answers_attempt_idx").on(table.quizAttemptId),
  ],
);
