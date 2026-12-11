import "server-only";

import { and, countDistinct, desc, eq, gt, inArray, isNull, lt, or } from "drizzle-orm";

import { db } from "@/lib/db";
import { childCredentials, children, parentProfiles, supportChatMessages, supportChats } from "@/lib/db/schema";
import { notifyChild } from "@/services/student-notifications";

const CHAT_TTL_DAYS = 3;

function expiryDate(from = new Date()): Date {
  return new Date(from.getTime() + CHAT_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export async function cleanupExpiredSupportChats(): Promise<void> {
  const now = new Date();
  const expired = await db.select({ id: supportChats.id }).from(supportChats).where(lt(supportChats.expiresAt, now)).limit(200);
  if (expired.length === 0) return;
  const ids = expired.map((r) => r.id);
  for (const id of ids) {
    await db.delete(supportChatMessages).where(eq(supportChatMessages.chatId, id));
    await db.delete(supportChats).where(eq(supportChats.id, id));
  }
}

export type SupportChatPreview = {
  body: string;
  senderType: string;
  senderName: string;
  createdAt: Date;
};

/**
 * Loads the newest message and unread count for each chat in one query so the
 * inbox can show a preview per student instead of forcing the reader to open
 * every conversation.
 */
async function summarizeChatMessages(
  chatIds: string[],
  unreadSender: "student" | "developer",
  readAtByChat: Map<string, Date | null>,
): Promise<Map<string, { lastMessage: SupportChatPreview | null; unreadCount: number }>> {
  const summary = new Map<string, { lastMessage: SupportChatPreview | null; unreadCount: number }>();
  for (const id of chatIds) summary.set(id, { lastMessage: null, unreadCount: 0 });
  if (chatIds.length === 0) return summary;

  const rows = await db
    .select({
      chatId: supportChatMessages.chatId,
      body: supportChatMessages.body,
      senderType: supportChatMessages.senderType,
      senderName: supportChatMessages.senderName,
      createdAt: supportChatMessages.createdAt,
    })
    .from(supportChatMessages)
    .where(inArray(supportChatMessages.chatId, chatIds))
    .orderBy(desc(supportChatMessages.createdAt));

  for (const row of rows) {
    const entry = summary.get(row.chatId);
    if (!entry) continue;
    if (!entry.lastMessage) {
      entry.lastMessage = {
        body: row.body,
        senderType: row.senderType,
        senderName: row.senderName,
        createdAt: row.createdAt,
      };
    }
    const readAt = readAtByChat.get(row.chatId);
    if (row.senderType === unreadSender && (!readAt || row.createdAt > readAt)) entry.unreadCount += 1;
  }

  return summary;
}

export async function listStudentSupportChats(childId: string) {
  await cleanupExpiredSupportChats();
  const rows = await db
    .select()
    .from(supportChats)
    .where(and(eq(supportChats.childId, childId), gt(supportChats.expiresAt, new Date())))
    .orderBy(desc(supportChats.updatedAt))
    .limit(10);
  const summary = await summarizeChatMessages(
    rows.map((row) => row.id),
    "developer",
    new Map(rows.map((row) => [row.id, row.studentLastReadAt])),
  );
  return rows.map((row) => ({ ...row, ...summary.get(row.id) }));
}

export async function createStudentSupportChat(input: { childId: string; childName: string; subject: string; message: string }) {
  await cleanupExpiredSupportChats();
  const now = new Date();
  const [result] = await db.insert(supportChats).values({
    childId: input.childId,
    childName: input.childName.slice(0, 120),
    subject: input.subject.slice(0, 120) || "General",
    status: "open",
    createdAt: now,
    updatedAt: now,
    expiresAt: expiryDate(now),
    studentLastReadAt: now,
    developerLastReadAt: null,
  }).$returningId();
  const chatId = result?.id;
  if (!chatId) throw new Error("Could not create chat");
  await db.insert(supportChatMessages).values({
    chatId,
    senderType: "student",
    senderName: input.childName.slice(0, 120),
    body: input.message.slice(0, 2000),
  });
  return chatId;
}

export async function listSupportChatMessages(chatId: string) {
  return db.select().from(supportChatMessages).where(eq(supportChatMessages.chatId, chatId)).orderBy(desc(supportChatMessages.createdAt)).limit(100);
}

export async function markStudentChatRead(childId: string, chatId: string): Promise<void> {
  await db
    .update(supportChats)
    .set({ studentLastReadAt: new Date() })
    .where(and(eq(supportChats.id, chatId), eq(supportChats.childId, childId)));
}

export async function getStudentSupportChat(childId: string, chatId: string) {
  const [chat] = await db.select().from(supportChats).where(and(eq(supportChats.id, chatId), eq(supportChats.childId, childId), gt(supportChats.expiresAt, new Date()))).limit(1);
  if (!chat) return null;
  await markStudentChatRead(childId, chatId);
  const messages = await listSupportChatMessages(chatId);
  return { chat, messages: messages.reverse() };
}

export async function sendStudentSupportMessage(input: { childId: string; chatId: string; body: string; childName: string }) {
  const [chat] = await db.select().from(supportChats).where(and(eq(supportChats.id, input.chatId), eq(supportChats.childId, input.childId), gt(supportChats.expiresAt, new Date()))).limit(1);
  if (!chat) throw new Error("Chat not found");
  const now = new Date();
  await db.insert(supportChatMessages).values({
    chatId: input.chatId,
    senderType: "student",
    senderName: input.childName.slice(0, 120),
    body: input.body.slice(0, 2000),
  });
  await db.update(supportChats).set({ updatedAt: now, studentLastReadAt: now, developerLastReadAt: null }).where(eq(supportChats.id, input.chatId));
}

export type DeveloperSupportChatSummary = {
  id: string;
  childId: string;
  childName: string;
  subject: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
  developerLastReadAt: Date | null;
  childProfile: {
    firstName: string;
    lastName: string | null;
    username: string | null;
    schoolClass: string | null;
    ageGroupCode: string | null;
    avatarId: string | null;
    parentName: string | null;
  } | null;
  lastMessage: SupportChatPreview | null;
  unreadCount: number;
};

export async function listDeveloperSupportChats(): Promise<DeveloperSupportChatSummary[]> {
  await cleanupExpiredSupportChats();
  const rows = await db
    .select({
      id: supportChats.id,
      childId: supportChats.childId,
      childName: supportChats.childName,
      subject: supportChats.subject,
      status: supportChats.status,
      createdAt: supportChats.createdAt,
      updatedAt: supportChats.updatedAt,
      expiresAt: supportChats.expiresAt,
      developerLastReadAt: supportChats.developerLastReadAt,
      firstName: children.firstName,
      lastName: children.lastName,
      schoolClass: children.schoolClass,
      ageGroupCode: children.ageGroupCode,
      avatarId: children.avatarId,
      username: childCredentials.username,
      parentName: parentProfiles.fullName,
    })
    .from(supportChats)
    .leftJoin(children, eq(children.id, supportChats.childId))
    .leftJoin(childCredentials, eq(childCredentials.childId, supportChats.childId))
    .leftJoin(parentProfiles, eq(parentProfiles.id, children.parentId))
    .where(gt(supportChats.expiresAt, new Date()))
    .orderBy(desc(supportChats.updatedAt))
    .limit(100);

  const summary = await summarizeChatMessages(
    rows.map((row) => row.id),
    "student",
    new Map(rows.map((row) => [row.id, row.developerLastReadAt])),
  );

  return rows.map((row) => ({
    id: row.id,
    childId: row.childId,
    childName: row.childName,
    subject: row.subject,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    expiresAt: row.expiresAt,
    developerLastReadAt: row.developerLastReadAt,
    childProfile: row.firstName
      ? {
          firstName: row.firstName,
          lastName: row.lastName,
          username: row.username,
          schoolClass: row.schoolClass,
          ageGroupCode: row.ageGroupCode,
          avatarId: row.avatarId,
          parentName: row.parentName,
        }
      : null,
    lastMessage: summary.get(row.id)?.lastMessage ?? null,
    unreadCount: summary.get(row.id)?.unreadCount ?? 0,
  }));
}

export async function markDeveloperChatRead(chatId: string): Promise<void> {
  await db.update(supportChats).set({ developerLastReadAt: new Date() }).where(eq(supportChats.id, chatId));
}

export async function getDeveloperSupportChat(chatId: string) {
  const [chat] = await db.select().from(supportChats).where(and(eq(supportChats.id, chatId), gt(supportChats.expiresAt, new Date()))).limit(1);
  if (!chat) return null;
  await markDeveloperChatRead(chatId);
  const messages = await listSupportChatMessages(chatId);
  return { chat, messages: messages.reverse() };
}

export async function sendDeveloperSupportMessage(input: { chatId: string; body: string; developerName: string }) {
  const [chat] = await db.select().from(supportChats).where(and(eq(supportChats.id, input.chatId), gt(supportChats.expiresAt, new Date()))).limit(1);
  if (!chat) throw new Error("Chat not found");
  const now = new Date();
  await db.insert(supportChatMessages).values({
    chatId: input.chatId,
    senderType: "developer",
    senderName: input.developerName.slice(0, 120),
    body: input.body.slice(0, 2000),
  });
  await db.update(supportChats).set({ updatedAt: now, status: "open", developerLastReadAt: now }).where(eq(supportChats.id, input.chatId));

  // In-app + PWA push notification to student.
  await notifyChild({
    childId: chat.childId,
    type: "support_reply",
    title: "Developer replied to your message",
    body: input.body.slice(0, 160),
    url: `/student/dashboard?supportChat=${encodeURIComponent(input.chatId)}`,
    tag: `support-reply-${input.chatId}`,
  }).catch(() => undefined);
}

export async function getStudentSupportUnreadCount(childId: string): Promise<number> {
  const [row] = await db
    .select({ value: countDistinct(supportChats.id) })
    .from(supportChats)
    .innerJoin(supportChatMessages, eq(supportChatMessages.chatId, supportChats.id))
    .where(
      and(
        eq(supportChats.childId, childId),
        gt(supportChats.expiresAt, new Date()),
        eq(supportChatMessages.senderType, "developer"),
        or(
          isNull(supportChats.studentLastReadAt),
          gt(supportChatMessages.createdAt, supportChats.studentLastReadAt),
        ),
      ),
    );
  return Number(row?.value ?? 0);
}

export async function getDeveloperSupportUnreadCount(): Promise<number> {
  const [row] = await db
    .select({ value: countDistinct(supportChats.id) })
    .from(supportChats)
    .innerJoin(supportChatMessages, eq(supportChatMessages.chatId, supportChats.id))
    .where(
      and(
        gt(supportChats.expiresAt, new Date()),
        eq(supportChatMessages.senderType, "student"),
        or(
          isNull(supportChats.developerLastReadAt),
          gt(supportChatMessages.createdAt, supportChats.developerLastReadAt),
        ),
      ),
    );
  return Number(row?.value ?? 0);
}
