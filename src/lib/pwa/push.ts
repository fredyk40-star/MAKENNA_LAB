"use client";

export async function getVapidPublicKey(): Promise<string> {
  const response = await fetch("/api/push/vapid-public-key", { cache: "no-store" });
  if (!response.ok) return "";
  const data = (await response.json()) as { publicKey?: string };
  return data.publicKey ?? "";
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

export async function subscribeToPush(): Promise<boolean> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    return false;
  }
  const publicKey = await getVapidPublicKey();
  if (!publicKey) return false;

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });
    const json = subscription.toJSON();
    const result = await postWithCsrf("/api/push/subscribe", {
      endpoint: subscription.endpoint,
      keys: { p256dh: json.keys?.p256dh, auth: json.keys?.auth },
      userAgent: navigator.userAgent,
    });
    return result.ok;
  } catch {
    return false;
  }
}

/** Sends a real test notification to the signed-in user's subscriptions. */
export async function sendTestPushNotification(): Promise<PushApiResult> {
  return postWithCsrf("/api/push/test", {});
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
