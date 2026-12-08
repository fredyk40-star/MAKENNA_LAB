import "server-only";

import { and, desc, eq, gt, lt } from "drizzle-orm";

import { db } from "@/lib/db";
import { supportChatMessages, supportChats } from "@/lib/db/schema";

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

export async function listStudentSupportChats(childId: string) {
  await cleanupExpiredSupportChats();
  const rows = await db
    .select()
    .from(supportChats)
    .where(and(eq(supportChats.childId, childId), gt(supportChats.expiresAt, new Date())))
    .orderBy(desc(supportChats.updatedAt))
    .limit(10);
  return rows;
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

export async function getStudentSupportChat(childId: string, chatId: string) {
  const [chat] = await db.select().from(supportChats).where(and(eq(supportChats.id, chatId), eq(supportChats.childId, childId), gt(supportChats.expiresAt, new Date()))).limit(1);
  if (!chat) return null;
  const messages = await listSupportChatMessages(chatId);
  return { chat, messages: messages.reverse() };
}

export async function sendStudentSupportMessage(input: { childId: string; chatId: string; body: string; childName: string }) {
  const [chat] = await db.select().from(supportChats).where(and(eq(supportChats.id, input.chatId), eq(supportChats.childId, input.childId), gt(supportChats.expiresAt, new Date()))).limit(1);
  if (!chat) throw new Error("Chat not found");
  await db.insert(supportChatMessages).values({
    chatId: input.chatId,
    senderType: "student",
    senderName: input.childName.slice(0, 120),
    body: input.body.slice(0, 2000),
  });
  await db.update(supportChats).set({ updatedAt: new Date() }).where(eq(supportChats.id, input.chatId));
}

export async function listDeveloperSupportChats() {
  await cleanupExpiredSupportChats();
  const rows = await db.select().from(supportChats).where(gt(supportChats.expiresAt, new Date())).orderBy(desc(supportChats.updatedAt)).limit(100);
  return rows;
}

export async function getDeveloperSupportChat(chatId: string) {
  const [chat] = await db.select().from(supportChats).where(and(eq(supportChats.id, chatId), gt(supportChats.expiresAt, new Date()))).limit(1);
  if (!chat) return null;
  const messages = await listSupportChatMessages(chatId);
  return { chat, messages: messages.reverse() };
}

export async function sendDeveloperSupportMessage(input: { chatId: string; body: string; developerName: string }) {
  const [chat] = await db.select().from(supportChats).where(and(eq(supportChats.id, input.chatId), gt(supportChats.expiresAt, new Date()))).limit(1);
  if (!chat) throw new Error("Chat not found");
  await db.insert(supportChatMessages).values({
    chatId: input.chatId,
    senderType: "developer",
    senderName: input.developerName.slice(0, 120),
    body: input.body.slice(0, 2000),
  });
  await db.update(supportChats).set({ updatedAt: new Date(), status: "open" }).where(eq(supportChats.id, input.chatId));
}
