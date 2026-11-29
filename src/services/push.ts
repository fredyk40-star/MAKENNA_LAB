import "server-only";

import * as webpush from "web-push";

import { and, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { pushSubscriptions } from "@/lib/db/schema";

export type PushPayload = {
  title: string;
  body?: string;
  url?: string;
  tag?: string;
  icon?: string;
  badge?: string;
};

function vapidConfigured(): boolean {
  return Boolean(process.env.VAPID_PUBLIC_KEY?.trim() && process.env.VAPID_PRIVATE_KEY?.trim());
}

function configureWebPush(): void {
  if (!vapidConfigured()) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT?.trim() || "mailto:support@makennalab.com",
    process.env.VAPID_PUBLIC_KEY!.trim(),
    process.env.VAPID_PRIVATE_KEY!.trim(),
  );
}

export function isPushConfigured(): boolean {
  return vapidConfigured();
}

export async function savePushSubscription(input: {
  userId?: string | null;
  childId?: string | null;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string | null;
}): Promise<void> {
  configureWebPush();
  const existing = await db
    .select({ id: pushSubscriptions.id })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.endpoint, input.endpoint))
    .limit(1);
  if (existing.length > 0) {
    await db
      .update(pushSubscriptions)
      .set({
        userId: input.userId ?? null,
        childId: input.childId ?? null,
        p256dh: input.p256dh,
        auth: input.auth,
        userAgent: input.userAgent ?? null,
        updatedAt: new Date(),
      })
      .where(eq(pushSubscriptions.endpoint, input.endpoint));
    return;
  }
  await db.insert(pushSubscriptions).values({
    userId: input.userId ?? null,
    childId: input.childId ?? null,
    endpoint: input.endpoint,
    p256dh: input.p256dh,
    auth: input.auth,
    userAgent: input.userAgent ?? null,
  });
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
}

/** Deletes a subscription only when it belongs to the signed-in parent or child. */
export async function removeOwnedPushSubscription(
  endpoint: string,
  owner: { userId?: string | null; childId?: string | null },
): Promise<void> {
  const conditions = [eq(pushSubscriptions.endpoint, endpoint)];
  if (owner.userId) conditions.push(eq(pushSubscriptions.userId, owner.userId));
  if (owner.childId) conditions.push(eq(pushSubscriptions.childId, owner.childId));
  if (conditions.length === 1) return;
  await db.delete(pushSubscriptions).where(and(...conditions));
}

async function sendToSubscription(sub: { endpoint: string; p256dh: string; auth: string }, payload: PushPayload): Promise<boolean> {
  if (!vapidConfigured()) return false;
  configureWebPush();
  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      },
      JSON.stringify(payload),
      { TTL: 60 * 60 * 24 },
    );
    return true;
  } catch (error) {
    const statusCode = (error as { statusCode?: number })?.statusCode;
    if (statusCode === 404 || statusCode === 410) {
      await removePushSubscription(sub.endpoint).catch(() => undefined);
    }
    return false;
  }
}

export async function sendPushToUser(userId: string, payload: PushPayload): Promise<number> {
  const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  let sent = 0;
  for (const sub of subs) {
    if (await sendToSubscription(sub, payload)) sent += 1;
  }
  return sent;
}

export async function sendPushToChild(childId: string, payload: PushPayload): Promise<number> {
  const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.childId, childId));
  let sent = 0;
  for (const sub of subs) {
    if (await sendToSubscription(sub, payload)) sent += 1;
  }
  return sent;
}

export async function sendPushToUsers(userIds: string[], payload: PushPayload): Promise<number> {
  if (userIds.length === 0) return 0;
  const subs = await db.select().from(pushSubscriptions);
  const allowed = new Set(userIds);
  let sent = 0;
  for (const sub of subs) {
    if (!sub.userId || !allowed.has(sub.userId)) continue;
    if (await sendToSubscription(sub, payload)) sent += 1;
  }
  return sent;
}
