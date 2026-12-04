"use client";

export type VapidConfig = {
  publicKey: string;
  keyVersion: string | null;
};

export async function getVapidConfig(): Promise<VapidConfig> {
  try {
    const response = await fetch("/api/push/vapid-public-key", { cache: "no-store" });
    if (!response.ok) return { publicKey: "", keyVersion: null };
    const data = (await response.json()) as { publicKey?: string; keyVersion?: string | null };
    return { publicKey: data.publicKey ?? "", keyVersion: data.keyVersion ?? null };
  } catch {
    return { publicKey: "", keyVersion: null };
  }
}

export async function getVapidPublicKey(): Promise<string> {
  return (await getVapidConfig()).publicKey;
}

/**
 * State-changing push endpoints use the same double-submit CSRF protection as
 * the rest of the API. Fetch a fresh token per request: issuing one rotates it.
 */
type PushApiResult = {
  ok: boolean;
  data: { error?: { message?: string } } & Record<string, unknown>;
};

async function postWithCsrf(url: string, body: Record<string, unknown>): Promise<PushApiResult> {
  const csrfResponse = await fetch("/api/auth/csrf", { cache: "no-store" });
  if (!csrfResponse.ok) return { ok: false, data: {} };
  const csrfData = (await csrfResponse.json()) as { csrfToken?: string };
  if (!csrfData.csrfToken) return { ok: false, data: {} };

  const response = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": csrfData.csrfToken,
    },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as PushApiResult["data"];
  return { ok: response.ok && data.ok !== false, data };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

/** True when the browser subscription was created with the current VAPID key. */
function matchesCurrentVapidKey(
  subscription: PushSubscription,
  publicKey: string,
): boolean {
  const applicationServerKey = subscription.options?.applicationServerKey;
  // Older browsers may not expose the key; avoid churning the subscription on
  // every visit when we cannot verify it.
  if (!applicationServerKey) return true;
  if (!publicKey) return false;
  const current = publicKey.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  const used = uint8ArrayToBase64Url(new Uint8Array(applicationServerKey));
  return used === current;
}

async function registerSubscription(subscription: PushSubscription): Promise<boolean> {
  const json = subscription.toJSON();
  const result = await postWithCsrf("/api/push/subscribe", {
    endpoint: subscription.endpoint,
    keys: { p256dh: json.keys?.p256dh, auth: json.keys?.auth },
    userAgent: navigator.userAgent,
  });
  return result.ok;
}

async function subscribeWithKey(publicKey: string): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  // A subscription is permanently bound to the key it was created with, so a
  // rotated VAPID key requires a fresh subscribe call.
  if (existing) await existing.unsubscribe();
  return registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
  });
}

export async function subscribeToPush(): Promise<boolean> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    return false;
  }
  const { publicKey } = await getVapidConfig();
  if (!publicKey) return false;

  try {
    const subscription = await subscribeWithKey(publicKey);
    return subscription ? registerSubscription(subscription) : false;
  } catch {
    return false;
  }
}

/**
 * Repairs a subscription created under an old VAPID key and refreshes the
 * server record. Returns true when the browser holds a valid subscription;
 * never prompts for permission (existing subscriptions already have it).
 */
export async function syncPushSubscription(): Promise<boolean> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    return false;
  }
  const { publicKey } = await getVapidConfig();
  if (!publicKey) return false;

  try {
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) return false;

    if (!matchesCurrentVapidKey(subscription, publicKey)) {
      subscription = await subscribeWithKey(publicKey);
      if (!subscription) return false;
    }

    // Re-registering is idempotent and stamps the current key version server-side.
    const registered = await registerSubscription(subscription);
    return registered || Boolean(subscription);
  } catch {
    return false;
  }
}

/** Sends a real test notification to the signed-in user's subscriptions. */
export async function sendTestPushNotification(): Promise<PushApiResult> {
  return postWithCsrf("/api/push/test", {});
}

export type PushEventOption = {
  type: string;
  label: string;
  description: string;
};

export type PushPreferences = {
  preferences: Record<string, boolean>;
  locked: Record<string, boolean>;
  eventTypes: PushEventOption[];
};

export type PushConfigurationStatus = {
  configured: boolean;
  subjectValid: boolean;
  keysMatch: boolean;
  ready: boolean;
  publicKeyFingerprint: string | null;
};

/**
 * Loads event preferences for the signed-in account, or for one child when a
 * parent passes `childId`. Null means unavailable.
 */
export async function getPushPreferences(childId?: string): Promise<PushPreferences | null> {
  try {
    const query = childId ? `?childId=${encodeURIComponent(childId)}` : "";
    const response = await fetch(`/api/push/preferences${query}`, {
      cache: "no-store",
      credentials: "include",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      preferences?: Record<string, boolean>;
      locked?: Record<string, boolean>;
      eventTypes?: PushEventOption[];
    };
    if (!data.preferences) return null;
    return {
      preferences: data.preferences,
      locked: data.locked ?? {},
      eventTypes: data.eventTypes ?? [],
    };
  } catch {
    return null;
  }
}

/**
 * Saves event preferences. A parent can target a child and choose whether to
 * lock the categories so the child cannot change them.
 */
export async function savePushPreferences(
  preferences: Record<string, boolean>,
  options: { childId?: string; lock?: boolean } = {},
): Promise<PushPreferences | null> {
  const result = await postWithCsrf("/api/push/preferences", {
    preferences,
    ...(options.childId ? { childId: options.childId } : {}),
    ...(typeof options.lock === "boolean" ? { lock: options.lock } : {}),
  });
  if (!result.ok) return null;
  return {
    preferences: (result.data.preferences as Record<string, boolean> | undefined) ?? {},
    locked: (result.data.locked as Record<string, boolean> | undefined) ?? {},
    eventTypes: [],
  };
}

/** Non-secret VAPID readiness for the Settings status panel. */
export async function getPushConfigurationStatus(): Promise<PushConfigurationStatus | null> {
  try {
    const response = await fetch("/api/push/status", { cache: "no-store" });
    if (!response.ok) return null;
    const data = (await response.json()) as { status?: PushConfigurationStatus };
    return data.status ?? null;
  } catch {
    return null;
  }
}


export async function unsubscribeFromPush(): Promise<boolean> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return false;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return true;
    // Remove the server record first so the UI only reports success when the
    // stored subscription is actually gone.
    const removed = await postWithCsrf("/api/push/unsubscribe", {
      endpoint: subscription.endpoint,
    });
    if (!removed.ok) return false;
    await subscription.unsubscribe();
    return true;
  } catch {
    return false;
  }
}
