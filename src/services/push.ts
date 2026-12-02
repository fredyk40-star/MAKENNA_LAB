import "server-only";

import { createECDH, createHash } from "node:crypto";
import * as webpush from "web-push";

import { and, eq, inArray } from "drizzle-orm";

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

function envValue(name: string): string {
  return process.env[name]?.trim() ?? "";
}

function normalizeBase64Url(value: string): string {
  return value.trim().replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function subjectIsValid(subject: string): boolean {
  try {
    const parsed = new URL(subject);
    return parsed.protocol === "mailto:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** Derives the public key from the private key without ever exposing the private key. */
function publicKeyFromPrivate(privateKey: string): string | null {
  try {
    const bytes = Buffer.from(normalizeBase64Url(privateKey), "base64url");
    const ecdh = createECDH("prime256v1");
    ecdh.setPrivateKey(bytes);
    return normalizeBase64Url(ecdh.getPublicKey().toString("base64url"));
  } catch {
    return null;
  }
}

export type PushConfigurationStatus = {
  configured: boolean;
  subjectValid: boolean;
  keysMatch: boolean;
  ready: boolean;
  publicKeyFingerprint: string | null;
};

/** Non-secret diagnostics for verifying a VAPID deployment. */
export function getPushConfigurationStatus(): PushConfigurationStatus {
  const publicKey = envValue("VAPID_PUBLIC_KEY");
  const privateKey = envValue("VAPID_PRIVATE_KEY");
  const subject = envValue("VAPID_SUBJECT") || "mailto:support@makennalab.com";
  const configured = Boolean(publicKey && privateKey);
  const keysMatch = configured ? publicKeyFromPrivate(privateKey) === normalizeBase64Url(publicKey) : false;
  const subjectValid = subjectIsValid(subject);

  return {
    configured,
    subjectValid,
    keysMatch,
    ready: configured && keysMatch && subjectValid,
    publicKeyFingerprint: publicKey
      ? createHash("sha256").update(normalizeBase64Url(publicKey)).digest("hex").slice(0, 12)
      : null,
  };
}

function vapidConfigured(): boolean {
  return Boolean(envValue("VAPID_PUBLIC_KEY") && envValue("VAPID_PRIVATE_KEY"));
}

function configureWebPush(): void {
  if (!vapidConfigured()) return;
  webpush.setVapidDetails(
    envValue("VAPID_SUBJECT") || "mailto:support@makennalab.com",
    envValue("VAPID_PUBLIC_KEY"),
    envValue("VAPID_PRIVATE_KEY"),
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
  try {
    configureWebPush();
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
    const code = (error as { code?: string })?.code;
    console.error("[push] delivery failed", {
      statusCode,
      code,
      reason: statusCode === 401 || statusCode === 403 ? "vapid_or_auth" : "delivery",
    });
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

export async function sendPushToChildren(childIds: string[], payload: PushPayload): Promise<number> {
  if (childIds.length === 0) return 0;
  const subs = await db.select().from(pushSubscriptions).where(inArray(pushSubscriptions.childId, childIds));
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
