import "server-only";

import { createECDH, createHash } from "node:crypto";
import * as webpush from "web-push";

import { and, eq, inArray, lte } from "drizzle-orm";

import { db } from "@/lib/db";
import { pushOutbox, pushSubscriptions } from "@/lib/db/schema";
import { runWithConcurrency } from "@/lib/notifications/concurrency";
import { isPermanentPushFailure, pushRetryDelayMs } from "@/lib/notifications/push-retry";
import { isStaleVapidKeyVersion } from "@/lib/notifications/vapid";
import { getDisabledOwnerIds } from "@/services/notification-preferences";

/** Upper bound on simultaneous push-service requests per fan-out. */
export const PUSH_SEND_CONCURRENCY = 10;

export type PushPayload = {
  title: string;
  body?: string;
  url?: string;
  tag?: string;
  icon?: string;
  badge?: string;
  /** Notification category used to honour per-account event preferences. */
  eventType?: string;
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
    publicKeyFingerprint: vapidKeyVersion(publicKey),
  };
}

/** Fingerprint of the configured VAPID public key, or null when unset. */
function vapidKeyVersion(publicKey: string): string | null {
  return publicKey
    ? createHash("sha256").update(normalizeBase64Url(publicKey)).digest("hex").slice(0, 12)
    : null;
}

/** Current VAPID key version used to detect stale push subscriptions. */
export function getVapidKeyVersion(): string | null {
  return vapidKeyVersion(envValue("VAPID_PUBLIC_KEY"));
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
  const vapidKeyVersion = getVapidKeyVersion();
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
        vapidKeyVersion,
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
    vapidKeyVersion,
  });
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
  await db.delete(pushOutbox).where(eq(pushOutbox.endpoint, endpoint));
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
  await db.delete(pushOutbox).where(eq(pushOutbox.endpoint, endpoint));
}

async function sendToSubscription(
  sub: { endpoint: string; p256dh: string; auth: string; vapidKeyVersion?: string | null },
  payload: PushPayload,
): Promise<boolean> {
  if (!vapidConfigured()) return false;
  if (isStaleVapidKeyVersion(sub.vapidKeyVersion, getVapidKeyVersion())) {
    // Created under the previous VAPID key; the browser must re-subscribe.
    await removePushSubscription(sub.endpoint).catch(() => undefined);
    return false;
  }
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
    } else {
      await enqueuePushOutbox(sub, payload, statusCode, code).catch(() => undefined);
    }
    return false;
  }
}

type OutboxPayload = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  payload: unknown;
  attempts: number;
  vapidKeyVersion?: string | null;
};

function backoffMinutes(attempts: number): number {
  return pushRetryDelayMs(attempts) / 60_000;
}

/** Queues a failed push for retry. Dead subscriptions (404/410) are not queued. */
async function enqueuePushOutbox(
  sub: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload,
  statusCode?: number,
  code?: string,
): Promise<void> {
  const reason = `status:${statusCode ?? "unknown"} code:${code ?? "none"}`;
  await db.insert(pushOutbox).values({
    endpoint: sub.endpoint,
    p256dh: sub.p256dh,
    auth: sub.auth,
    payload: payload as unknown as Record<string, unknown>,
    eventType: payload.eventType ?? null,
    vapidKeyVersion: getVapidKeyVersion(),
    status: "pending",
    attempts: 1,
    lastError: reason.slice(0, 500),
    nextAttemptAt: new Date(Date.now() + backoffMinutes(1) * 60_000),
  });
}

async function deliverOutboxItem(item: OutboxPayload): Promise<"sent" | "pending" | "dead"> {
  if (!vapidConfigured()) return "pending";
  if (isStaleVapidKeyVersion(item.vapidKeyVersion, getVapidKeyVersion())) {
    await removePushSubscription(item.endpoint).catch(() => undefined);
    await db.delete(pushOutbox).where(eq(pushOutbox.id, item.id));
    return "dead";
  }
  try {
    configureWebPush();
    await webpush.sendNotification(
      { endpoint: item.endpoint, keys: { p256dh: item.p256dh, auth: item.auth } },
      JSON.stringify(item.payload),
      { TTL: 60 * 60 * 24 },
    );
    await db.delete(pushOutbox).where(eq(pushOutbox.id, item.id));
    return "sent";
  } catch (error) {
    const statusCode = (error as { statusCode?: number })?.statusCode;
    const code = (error as { code?: string })?.code;
    const attempts = item.attempts + 1;
    if (statusCode === 404 || statusCode === 410) {
      await removePushSubscription(item.endpoint).catch(() => undefined);
      await db.delete(pushOutbox).where(eq(pushOutbox.id, item.id));
      return "dead";
    }
    const permanent = isPermanentPushFailure(attempts);
    await db
      .update(pushOutbox)
      .set({
        status: permanent ? "failed" : "pending",
        attempts,
        lastError: `status:${statusCode ?? "unknown"} code:${code ?? "none"}`.slice(0, 500),
        nextAttemptAt: new Date(Date.now() + backoffMinutes(attempts) * 60_000),
        updatedAt: new Date(),
      })
      .where(eq(pushOutbox.id, item.id));
    return permanent ? "dead" : "pending";
  }
}

/** Processes pending push outbox rows. Safe to call from cron/worker. */
export async function processPushOutbox(limit = 50): Promise<{ processed: number; sent: number; dead: number; pending: number }> {
  const rows = await db
    .select({
      id: pushOutbox.id,
      endpoint: pushOutbox.endpoint,
      p256dh: pushOutbox.p256dh,
      auth: pushOutbox.auth,
      payload: pushOutbox.payload,
      attempts: pushOutbox.attempts,
      vapidKeyVersion: pushOutbox.vapidKeyVersion,
    })
    .from(pushOutbox)
    .where(and(eq(pushOutbox.status, "pending"), lte(pushOutbox.nextAttemptAt, new Date())))
    .limit(limit);

  const results = await runWithConcurrency(rows, PUSH_SEND_CONCURRENCY, (row) =>
    deliverOutboxItem(row as OutboxPayload).catch(() => "pending" as const),
  );
  let sent = 0;
  let dead = 0;
  let pending = 0;
  for (const result of results) {
    if (result === "sent") sent += 1;
    else if (result === "dead") dead += 1;
    else pending += 1;
  }
  return { processed: rows.length, sent, dead, pending };
}

async function sendToSubscriptions(
  subs: { endpoint: string; p256dh: string; auth: string; vapidKeyVersion?: string | null }[],
  payload: PushPayload,
): Promise<number> {
  const results = await runWithConcurrency(subs, PUSH_SEND_CONCURRENCY, (sub) =>
    sendToSubscription(sub, payload).catch(() => false),
  );
  return results.filter(Boolean).length;
}

export async function sendPushToUser(userId: string, payload: PushPayload): Promise<number> {
  const disabled = await getDisabledOwnerIds("user", [userId], payload.eventType);
  if (disabled.has(userId)) return 0;
  const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  return sendToSubscriptions(subs, payload);
}

export async function sendPushToChild(childId: string, payload: PushPayload): Promise<number> {
  const disabled = await getDisabledOwnerIds("child", [childId], payload.eventType);
  if (disabled.has(childId)) return 0;
  const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.childId, childId));
  return sendToSubscriptions(subs, payload);
}

export async function sendPushToChildren(childIds: string[], payload: PushPayload): Promise<number> {
  if (childIds.length === 0) return 0;
  const disabled = await getDisabledOwnerIds("child", childIds, payload.eventType);
  const allowed = childIds.filter((id) => !disabled.has(id));
  if (allowed.length === 0) return 0;
  const subs = await db.select().from(pushSubscriptions).where(inArray(pushSubscriptions.childId, allowed));
  return sendToSubscriptions(subs, payload);
}

export async function sendPushToUsers(userIds: string[], payload: PushPayload): Promise<number> {
  if (userIds.length === 0) return 0;
  const disabled = await getDisabledOwnerIds("user", userIds, payload.eventType);
  const allowed = userIds.filter((id) => !disabled.has(id));
  if (allowed.length === 0) return 0;
  const subs = await db.select().from(pushSubscriptions).where(inArray(pushSubscriptions.userId, allowed));
  return sendToSubscriptions(subs, payload);
}
