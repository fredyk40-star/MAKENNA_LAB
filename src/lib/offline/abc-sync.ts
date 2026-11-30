/**
 * Offline sync layer for ABC Learning World.
 *
 * Stores learning progress records in IndexedDB when the device is offline,
 * and synchronises them to the server when connectivity returns.
 *
 * SECURITY:
 * - Does NOT store PINs, tokens, or authentication secrets.
 * - Stores only activity records (childId from the authenticated session, letterId, flags, points).
 * - The childId is set server-side on sync; we store it here only as a local reference.
 */

const DB_NAME = "makenna-abc-offline";
const DB_VERSION = 1;
const PROGRESS_STORE = "pending_progress";
const SYNC_STATUS_STORE = "sync_status";

/** Open (or create) the IndexedDB database */
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROGRESS_STORE)) {
        const store = db.createObjectStore(PROGRESS_STORE, { keyPath: "localId" });
        store.createIndex("synced", "synced", { unique: false });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(SYNC_STATUS_STORE)) {
        db.createObjectStore(SYNC_STATUS_STORE, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export interface OfflineProgressRecord {
  localId: string;        // UUID generated client-side
  letterId: string;
  completedFlags: number;
  pointsEarned: number;
  rewardKey?: string;
  createdAt: number;      // Date.now()
  synced: 0 | 1;          // 0 = pending, 1 = synced
  syncedAt?: number;
  retries: number;
}

/** Generate a simple UUID for local records */
function localUUID(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Save a progress record to IndexedDB for later sync */
export async function saveProgressOffline(record: Omit<OfflineProgressRecord, "localId" | "createdAt" | "synced" | "retries">): Promise<string> {
  const db = await openDB();
  const localId = localUUID();
  const entry: OfflineProgressRecord = {
    ...record,
    localId,
    createdAt: Date.now(),
    synced: 0,
    retries: 0,
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROGRESS_STORE, "readwrite");
    tx.objectStore(PROGRESS_STORE).put(entry);
    tx.oncomplete = () => resolve(localId);
    tx.onerror = () => reject(tx.error);
  });
}

/** Get all pending (unsynced) progress records */
export async function getPendingProgress(): Promise<OfflineProgressRecord[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROGRESS_STORE, "readonly");
    const idx = tx.objectStore(PROGRESS_STORE).index("synced");
    const request = idx.getAll(IDBKeyRange.only(0));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Mark a record as successfully synced */
async function markSynced(localId: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROGRESS_STORE, "readwrite");
    const store = tx.objectStore(PROGRESS_STORE);
    const getReq = store.get(localId);
    getReq.onsuccess = () => {
      const record = getReq.result as OfflineProgressRecord | undefined;
      if (record) {
        record.synced = 1;
        record.syncedAt = Date.now();
        store.put(record);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Increment retry counter for a failed sync attempt */
async function incrementRetries(localId: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROGRESS_STORE, "readwrite");
    const store = tx.objectStore(PROGRESS_STORE);
    const getReq = store.get(localId);
    getReq.onsuccess = () => {
      const record = getReq.result as OfflineProgressRecord | undefined;
      if (record) {
        record.retries += 1;
        store.put(record);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Delete synced records older than 7 days to keep IndexedDB clean */
export async function cleanupSynced(): Promise<number> {
  const db = await openDB();
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROGRESS_STORE, "readwrite");
    const store = tx.objectStore(PROGRESS_STORE);
    const idx = store.index("synced");
    const request = idx.openCursor(IDBKeyRange.only(1));
    let deleted = 0;
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) {
        const record = cursor.value as OfflineProgressRecord;
        if (record.syncedAt && record.syncedAt < cutoff) {
          cursor.delete();
          deleted++;
        }
        cursor.continue();
      }
    };
    tx.oncomplete = () => resolve(deleted);
    tx.onerror = () => reject(tx.error);
  });
}

const MAX_RETRIES = 5;

/**
 * Synchronise all pending offline progress records to the server.
 *
 * Returns { synced: number, failed: number, pending: number }.
 */
export async function syncProgress(): Promise<{ synced: number; failed: number; pending: number }> {
  const pending = await getPendingProgress();
  let synced = 0;
  let failed = 0;

  for (const record of pending) {
    if (record.retries >= MAX_RETRIES) {
      failed++;
      continue;
    }
    try {
      const res = await fetch("/api/learning/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          letterId: record.letterId,
          completedFlags: record.completedFlags,
          pointsEarned: record.pointsEarned,
          rewardKey: record.rewardKey,
          offlineLocalId: record.localId,       // server can use this for dedup
          offlineCreatedAt: record.createdAt,
        }),
      });
      if (res.ok) {
        await markSynced(record.localId);
        synced++;
      } else {
        await incrementRetries(record.localId);
        failed++;
      }
    } catch {
      await incrementRetries(record.localId);
      failed++;
    }
  }

  // Clean up old synced records
  await cleanupSynced();

  return { synced, failed, pending: pending.length - synced - failed };
}

/** Get the current sync status summary */
export async function getSyncStatus(): Promise<{ pending: number; synced: number; total: number }> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROGRESS_STORE, "readonly");
    const store = tx.objectStore(PROGRESS_STORE);
    const allReq = store.count();
    const pendingReq = store.index("synced").count(IDBKeyRange.only(0));
    tx.oncomplete = () => {
      const total = allReq.result;
      const pending = pendingReq.result;
      resolve({ pending, synced: total - pending, total });
    };
    tx.onerror = () => reject(tx.error);
  });
}
