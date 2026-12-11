"use client";

/**
 * Offline submission queue.
 *
 * Only learner submissions and daily activity completions are queued. Cookies,
 * PINs, passwords and CSRF tokens are never persisted; a fresh CSRF token is
 * issued for each replay. Server-side records make retries idempotent.
 */

const DATABASE_NAME = "makenna-pwa";
const STORE_NAME = "pending-submissions";
const DATABASE_VERSION = 1;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_DAILY_ACTIVITY_AGE_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 32_000;
const SYNC_FLAG = "makenna:pwa-syncing";

const ALLOWED_PREFIXES = [
  "/api/student/lessons/",
  "/api/student/quizzes/",
  "/api/student/games/",
  "/api/child/daily-learning/",
];
const FORBIDDEN_KEYS = new Set([
  "password",
  "pin",
  "token",
  "csrf",
  "csrftoken",
  "authorization",
  "cookie",
  "secret",
  "apikey",
  "gemini_api_key",
]);

export type QueuedSubmission = {
  id: string;
  kind: "lesson" | "quiz" | "game" | "exercise";
  url: string;
  method: "POST";
  body: Record<string, unknown>;
  idempotencyKey: string;
  createdAt: number;
  attempts: number;
  blocked: boolean;
  lastError?: string;
  lastAttemptAt?: number;
};

export type SyncResult = {
  sent: number;
  failed: number;
  blocked: number;
  syncedLessons: Array<{
    id: string;
    url: string;
    progressPercent: number;
    response: unknown;
  }>;
};

type CsrfResponse = { csrfToken?: string };

function hasForbiddenKeys(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(hasForbiddenKeys);
  return Object.entries(value).some(([key, nested]) => {
    const normalised = key.toLowerCase().replace(/[^a-z0-9]/g, "");
    return FORBIDDEN_KEYS.has(normalised) || hasForbiddenKeys(nested);
  });
}

function validateSubmission(input: Omit<QueuedSubmission, "createdAt" | "attempts" | "blocked">): void {
  if (typeof window === "undefined" || !window.indexedDB) {
    throw new Error("Offline queue is not supported by this browser.");
  }
  const parsed = new URL(input.url, window.location.origin);
  if (parsed.origin !== window.location.origin) throw new Error("Only Makenna submissions can be queued.");
  if (!ALLOWED_PREFIXES.some((prefix) => parsed.pathname.startsWith(prefix))) {
    throw new Error("This submission type cannot be queued offline.");
  }
  if (input.method !== "POST") throw new Error("Only POST submissions can be queued.");
  if (!input.idempotencyKey || !/^[a-zA-Z0-9:_-]{8,100}$/.test(input.idempotencyKey)) {
    throw new Error("A valid server idempotency key is required.");
  }
  if (typeof input.body !== "object" || input.body === null || Array.isArray(input.body)) {
    throw new Error("Submission body must be an object.");
  }
  if (hasForbiddenKeys(input.body)) throw new Error("Credential fields cannot be queued offline.");
  if (new TextEncoder().encode(JSON.stringify(input.body)).length > MAX_BODY_BYTES) {
    throw new Error("Submission is too large to queue offline.");
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt");
        store.createIndex("idempotencyKey", "idempotencyKey", { unique: true });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open the offline queue."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Offline queue transaction failed."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Offline queue transaction aborted."));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Offline queue request failed."));
  });
}

export async function enqueueSubmission(
  input: Omit<QueuedSubmission, "createdAt" | "attempts" | "blocked">,
): Promise<string> {
  validateSubmission(input);
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const index = store.index("idempotencyKey");
    const existing = await requestResult<QueuedSubmission | undefined>(index.get(input.idempotencyKey));
    if (existing) return existing.id;

    const record: QueuedSubmission = {
      ...input,
      createdAt: Date.now(),
      attempts: 0,
      blocked: false,
    };
    store.put(record);
    await transactionDone(transaction);
    try {
      const { registerBackgroundSync } = await import("./register");
      await registerBackgroundSync();
    } catch {
      // Foreground sync fallback remains.
    }
    return record.id;
  } finally {
    database.close();
  }
}

export async function listPendingSubmissions(): Promise<QueuedSubmission[]> {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const records = await requestResult<QueuedSubmission[]>(
      transaction.objectStore(STORE_NAME).getAll() as IDBRequest<QueuedSubmission[]>,
    );
    return records.sort((a, b) => a.createdAt - b.createdAt);
  } finally {
    database.close();
  }
}

export async function pendingSubmissionCount(): Promise<number> {
  try {
    return (await listPendingSubmissions()).filter((item) => !item.blocked).length;
  } catch {
    return 0;
  }
}

async function putSubmission(database: IDBDatabase, record: QueuedSubmission): Promise<void> {
  const transaction = database.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).put(record);
  await transactionDone(transaction);
}

async function removeSubmission(database: IDBDatabase, id: string): Promise<void> {
  const transaction = database.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).delete(id);
  await transactionDone(transaction);
}

async function freshCsrfToken(): Promise<string | null> {
  const response = await fetch("/api/auth/csrf", {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) return null;
  const body = (await response.json()) as CsrfResponse;
  return body.csrfToken ?? null;
}

function announce(result: SyncResult): void {
  window.dispatchEvent(new CustomEvent("makenna:pwa-sync", { detail: result }));
}

/** Replays queued submissions once connectivity returns. Safe to call often. */
export async function syncPendingQueue(): Promise<SyncResult> {
  const result: SyncResult = { sent: 0, failed: 0, blocked: 0, syncedLessons: [] };
  if (typeof window === "undefined" || !window.indexedDB || !navigator.onLine) return result;
  if (sessionStorage.getItem(SYNC_FLAG)) return result;

  sessionStorage.setItem(SYNC_FLAG, "1");
  let database: IDBDatabase | null = null;
  try {
    database = await openDatabase();
    const pending = await listPendingSubmissions();
    const now = Date.now();
    for (const record of pending) {
      if (record.blocked) {
        result.blocked += 1;
        continue;
      }
      const maxAge = record.url.startsWith("/api/child/daily-learning/")
        ? MAX_DAILY_ACTIVITY_AGE_MS
        : MAX_AGE_MS;
      if (now - record.createdAt > maxAge) {
        await removeSubmission(database, record.id);
        continue;
      }

      const backoffMs = Math.min(1000 * 2 ** record.attempts, 60_000);
      if (record.lastAttemptAt && now - record.lastAttemptAt < backoffMs) {
        result.failed += 1;
        continue;
      }

      const token = await freshCsrfToken();
      if (!token) {
        result.blocked += 1;
        await putSubmission(database, {
          ...record,
          blocked: true,
          lastError: "Sign in again to synchronise this answer.",
        });
        break;
      }

      try {
        const response = await fetch(record.url, {
          method: record.method,
          credentials: "include",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": token,
          },
          body: JSON.stringify(record.body),
        });

        if (response.ok) {
          const lessonResponse = record.kind === "lesson" ? await response.json() : undefined;
          await removeSubmission(database, record.id);
          result.sent += 1;
          if (record.kind === "lesson") {
            result.syncedLessons.push({
              id: record.id,
              url: record.url,
              progressPercent: typeof record.body.progressPercent === "number"
                ? record.body.progressPercent
                : 100,
              response: lessonResponse,
            });
          }
          continue;
        }

        if (response.status === 401 || response.status === 403) {
          await putSubmission(database, {
            ...record,
            blocked: true,
            lastAttemptAt: now,
            lastError: "Sign in again to synchronise this answer.",
          });
          result.blocked += 1;
          break;
        }

        await putSubmission(database, {
          ...record,
          attempts: record.attempts + 1,
          lastAttemptAt: now,
          lastError: `Server returned ${response.status}.`,
          blocked: record.attempts + 1 >= 5,
        });
        result.failed += 1;
      } catch {
        await putSubmission(database, {
          ...record,
          attempts: record.attempts + 1,
          lastAttemptAt: now,
          lastError: "Connection lost while synchronising.",
        });
        result.failed += 1;
        break;
      }
    }
  } catch {
    result.failed += 1;
  } finally {
    database?.close();
    sessionStorage.removeItem(SYNC_FLAG);
    announce(result);
  }
  return result;
}

/** Called on logout so queued answers never linger for the next learner. */
export async function clearPendingSubmissions(): Promise<void> {
  if (typeof window === "undefined" || !window.indexedDB) return;
  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).clear();
    await transactionDone(transaction);
  } finally {
    database.close();
  }
}

export async function clearBlockedSubmissions(): Promise<void> {
  if (typeof window === "undefined" || !window.indexedDB) return;
  const database = await openDatabase();
  try {
    const pending = await listPendingSubmissions();
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    for (const item of pending) {
      if (item.blocked) store.delete(item.id);
    }
    await transactionDone(transaction);
  } finally {
    database.close();
  }
}
