import { date, foreignKey, index, mysqlTable, timestamp, unique, varchar } from "drizzle-orm/mysql-core";

import { classes } from "./curriculum";
import { users } from "./identity";
import { lessons } from "./learning";

/**
 * SCHOOL AND CLASSROOM DOMAIN
 *
 * A teacher is a normal `users` row with the seeded `teacher` role. This table
 * only links that account to the school classes it may view. Children join a
 * class through the nullable `children.class_id` link, so a teacher never sees
 * a child whose parent has not chosen that class.
 */

export const teacherClassLinks = mysqlTable(
  "teacher_class_links",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 36 }).notNull(),
    classId: varchar("class_id", { length: 36 }).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("teacher_class_links_user_class_unique").on(table.userId, table.classId),
    foreignKey({ columns: [table.userId], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ columns: [table.classId], foreignColumns: [classes.id] }).onDelete("cascade").onUpdate("cascade"),
    index("teacher_class_links_class_idx").on(table.classId),
  ],
);

/** A lesson a teacher has set for a whole class. */
export const classAssignments = mysqlTable(
  "class_assignments",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    classId: varchar("class_id", { length: 36 }).notNull(),
    lessonId: varchar("lesson_id", { length: 36 }).notNull(),
    assignedBy: varchar("assigned_by", { length: 36 }).notNull(),
    note: varchar("note", { length: 200 }),
    dueAt: date("due_at", { mode: "string" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    unique("class_assignments_class_lesson_unique").on(table.classId, table.lessonId),
    foreignKey({ name: "class_assignments_class_fk", columns: [table.classId], foreignColumns: [classes.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ name: "class_assignments_lesson_fk", columns: [table.lessonId], foreignColumns: [lessons.id] }).onDelete("cascade").onUpdate("cascade"),
    foreignKey({ name: "class_assignments_teacher_fk", columns: [table.assignedBy], foreignColumns: [users.id] }).onDelete("cascade").onUpdate("cascade"),
    index("class_assignments_class_idx").on(table.classId),
  ],
);

export type ClassAssignmentRow = typeof classAssignments.$inferSelect;
export type TeacherClassLinkRow = typeof teacherClassLinks.$inferSelect;
