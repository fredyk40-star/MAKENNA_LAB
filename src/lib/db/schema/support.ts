import { randomUUID } from "node:crypto";

import { index, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

export const supportChats = mysqlTable(
  "support_chats",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    childId: varchar("child_id", { length: 36 }).notNull(),
    childName: varchar("child_name", { length: 120 }).notNull(),
    subject: varchar("subject", { length: 120 }).notNull().default("General"),
    status: varchar("status", { length: 20 }).notNull().default("open"), // open|closed
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
    expiresAt: timestamp("expires_at").notNull(),
    studentLastReadAt: timestamp("student_last_read_at"),
    developerLastReadAt: timestamp("developer_last_read_at"),
  },
  (table) => [
    index("support_chats_child_idx").on(table.childId),
    index("support_chats_expires_idx").on(table.expiresAt),
    index("support_chats_status_idx").on(table.status),
  ],
);

export const supportChatMessages = mysqlTable(
  "support_chat_messages",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    chatId: varchar("chat_id", { length: 36 }).notNull(),
    senderType: varchar("sender_type", { length: 20 }).notNull(), // student|developer
    senderName: varchar("sender_name", { length: 120 }).notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("support_chat_messages_chat_idx").on(table.chatId),
    index("support_chat_messages_created_idx").on(table.createdAt),
  ],
);
