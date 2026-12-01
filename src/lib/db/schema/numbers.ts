import { int, mysqlTable, timestamp, unique, varchar, foreignKey, index } from "drizzle-orm/mysql-core";

import { children } from "./parent-child";

export const numberActivityProgress = mysqlTable(
  "number_activity_progress",
  {
    id: varchar("id", { length: 36 }).notNull().primaryKey().$defaultFn(() => crypto.randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    activityKey: varchar("activity_key", { length: 80 }).notNull(),
    completionCount: int("completion_count").notNull().default(0),
    totalPoints: int("total_points").notNull().default(0),
    bestScore: int("best_score").notNull().default(0),
    lastActivityAt: timestamp("last_activity_at", { mode: "date" }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.childId], foreignColumns: [children.id] }).onDelete("cascade").onUpdate("cascade"),
    unique("number_activity_child_key_unique").on(table.childId, table.activityKey),
    index("number_activity_child_idx").on(table.childId),
  ],
);
