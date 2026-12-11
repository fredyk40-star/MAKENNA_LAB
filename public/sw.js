/* MAKENNA LAB service worker - app shell, approved lesson cache, safe sync. */
/* global self, caches, clients, fetch, indexedDB */

/* Keep the cache name stable so a service-worker update does not evict the
   lesson packs a child already saved. New shell entries are added on install. */
const VERSION = "makenna-lab-pwa-v27";
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;
const LESSON_CACHE = `${VERSION}-lessons`;
const ALPHABET_CACHE = `${VERSION}-alphabet`;
const CACHE_NAMES = [SHELL_CACHE, ASSET_CACHE, LESSON_CACHE, ALPHABET_CACHE];
const CHILD_PACK_WORDS = [
  "ant", "apple", "ball", "banana", "car", "cat", "dog", "drum", "egg", "elephant",
  "fish", "frog", "goat", "grapes", "hat", "house", "igloo", "insect", "jar", "juice",
  "key", "kite", "leaf", "lion", "mango", "moon", "nest", "net", "orange", "owl",
  "pencil", "pig", "queen", "quilt", "rabbit", "rainbow", "star", "sun", "tiger", "tree",
  "umbrella", "uniform", "van", "violin", "water", "whale", "xray", "xylophone", "yam",
  "yoyo", "zebra", "zipper",
];
const CHILD_PACK_ASSETS = CHILD_PACK_WORDS.flatMap((word) => [
  `/images/${word}.png`,
  `/audio/${word}.mp3`,
]);

const ROOT = self.registration.scope;
const url = (path) => new URL(path, ROOT).toString();

const PRECACHE = [
  url("./"),
  url("./login"),
  url("./student/login"),
  url("./student/login?pwa=1"),
  url("./contact"),
  url("./offline"),
  url("./offline/lessons"),
  url("./offline/lessons/read"),
  url("./offline/tutor"),
  url("./install"),
  url("./manifest.webmanifest"),
  url("./icons/icon-192.png"),
  url("./icons/icon-512.png"),
  url("./icons/apple-touch-icon.png"),
  url("./icons/favicon-32.png"),
  url("./logo/Makenna%20Lab%20Learning%20Emblem-1.png"),
  url("./child/login"),
  url("./child/abc-learning"),
  url("./child/abc-learning/learn-letters"),
  url("./child/abc-learning/phonics"),
  url("./child/abc-learning/read-along"),
  url("./child/abc-learning/tracing"),
  url("./child/abc-learning/vocabulary"),
  url("./child/abc-learning/games"),
  url("./child/abc-learning/progress"),
  url("./child/abc-learning/rewards"),
  url("./child/culture"),
  url("./child/discovery"),
  url("./child/123-numbers"),
  url("./child/123-numbers/learn"),
  url("./child/123-numbers/count"),
  url("./child/123-numbers/names"),
  url("./child/123-numbers/tracing"),
  url("./child/123-numbers/matching"),
  url("./child/123-numbers/compare"),
  url("./child/123-numbers/operations"),
  url("./child/123-numbers/patterns"),
  url("./child/123-numbers/shapes-measurement"),
  url("./child/123-numbers/everyday"),
  url("./child/123-numbers/games"),
  url("./child/123-numbers/practice"),
  url("./child/123-numbers/practice?mission=1"),
  url("./child/123-numbers/progress"),
  url("./child/123-numbers/rewards"),
  url("./images/apple.png"),
  url("./images/mango.png"),
  url("./images/banana.png"),
  url("./images/orange.png"),
  url("./images/ball.png"),
  url("./images/pencil.png"),
  url("./images/star.png"),
  url("./images/tree.png"),
  url("./images/fish.png"),
  url("./images/car.png"),
];

const OFFLINE_FALLBACK = url("./offline");
const LESSON_PREFIX = "/api/offline/lessons/";
const ALPHABET_API_PREFIX = "/api/learning/";
const QUEUE_DB_NAME = "makenna-pwa";
const QUEUE_STORE = "pending-submissions";
const QUEUE_DB_VERSION = 1;
const QUEUE_SYNC_TAG = "makenna-sync-pending";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_DAILY_ACTIVITY_AGE_MS = 90 * 24 * 60 * 60 * 1000;

/** Check if URL is an alphabet learning page */
function isAlphabetPage(pathname) {
  return pathname.startsWith("/child/abc-learning");
}

/** Check if URL is an alphabet API call (letters, progress, rewards) */
function isAlphabetApi(pathname) {
  return pathname === `${ALPHABET_API_PREFIX}letters`;
}

/** Network-first with alphabet cache fallback for learning API responses */
async function alphabetNetworkFirst(request) {
  const cache = await caches.open(ALPHABET_CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok && !response.headers.has("set-cookie")) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    return new Response(
      JSON.stringify({ ok: false, offline: true, error: { code: "offline", message: "You are offline. Some data may not be available." } }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }
}

/** Cache only shared alphabet lesson content, never child-specific learning data. */
async function prefetchAlphabetData() {
  try {
    const lettersRequest = new Request(url("./api/learning/letters"), {
      credentials: "include",
      cache: "no-store",
    });
    const response = await fetch(lettersRequest);
    if (!response.ok || response.headers.has("set-cookie")) return false;

    const cache = await caches.open(ALPHABET_CACHE);
    await cache.put(lettersRequest, response.clone());
    return true;
  } catch {
    return false;
  }
}

function isSensitive(pathname) {
  // Student sign-in is public and part of the offline launch shell. Every
  // other /student/ page remains private and is never intercepted.
  if (pathname === "/student/login") return false;
  if (pathname.startsWith("/api/auth/")) return true;
  if (pathname.startsWith("/api/parent/")) return true;
  if (pathname.startsWith("/api/developer/")) return true;
  if (pathname.startsWith("/api/student/")) return true;
  if (pathname.startsWith("/api/children")) return true;
  if (pathname === "/api/learning/progress" || pathname === "/api/learning/rewards") return true;
  if (pathname.startsWith("/child/customize")) return true;
  if (pathname.startsWith("/admin-setup") || pathname.startsWith("/mfa")) return true;
  if (pathname.startsWith("/parent/") || pathname.startsWith("/developer/")) return true;
  if (pathname.startsWith("/dashboard")) return true;
  if (pathname.startsWith("/student/")) return true;
  return false;
}

function isCacheableAsset(pathname) {
  if (pathname.startsWith("/api/")) return false;
  return /\.(?:png|jpe?g|webp|avif|svg|gif|ico|woff2?|mp3|wav|m4a|ogg)$/i.test(pathname);
}

function isPublicShell(pathname) {
  return (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/student/login" ||
    pathname === "/child/login" ||
    pathname === "/contact" ||
    pathname === "/offline" ||
    pathname === "/offline/lessons" || pathname === "/offline/lessons/read" ||
    pathname === "/offline/tutor" ||
    pathname === "/install" ||
    pathname === "/manifest.webmanifest" ||
    pathname.startsWith("/offline/lessons/")
  );
}

async function cacheFirst(cacheName, request) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  // Media elements request byte ranges and receive 206 responses, which the
  // Cache API refuses to store. Let those requests go straight to the network
  // (or the browser's own media cache) instead of failing a valid clip.
  if (request.headers.has("range")) return fetch(request);

  try {
    const response = await fetch(request);
    if (response && response.status === 200 && response.type === "basic") {
      try {
        await cache.put(request, response.clone());
      } catch {
        // A full disk or opaque response must not break playback or rendering.
      }
    }
    return response;
  } catch {
    if (cached) return cached;
    return Response.error();
  }
}

async function networkFirstShell(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (
      response &&
      response.ok &&
      response.type === "basic" &&
      !response.headers.has("set-cookie")
    ) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    const requestUrl = new URL(request.url);
    if (requestUrl.pathname === "/offline/lessons") {
      const reader = await cache.match(url("./offline/lessons"));
      if (reader) return reader;
    }
    const fallback = await cache.match(OFFLINE_FALLBACK);
    if (fallback) return fallback;
    return Response.error();
  }
}

async function getChildPackStatus() {
  const cache = await caches.open(ASSET_CACHE);
  let cached = 0;
  for (const asset of CHILD_PACK_ASSETS) {
    if (await cache.match(url(`.${asset}`))) cached++;
  }
  const alphabetCache = await caches.open(ALPHABET_CACHE);
  const lettersRequest = new Request(url("./api/learning/letters"), { credentials: "include" });
  if (await alphabetCache.match(lettersRequest)) cached++;

  const shell = await caches.open(SHELL_CACHE);
  const abcReady = Boolean(await shell.match(url("./child/abc-learning")));
  const numbersReady = Boolean(await shell.match(url("./child/123-numbers")));
  return { cached, total: CHILD_PACK_ASSETS.length + 1, abcReady, numbersReady };
}

async function prefetchChildPack(port) {
  let saved = 0;
  let failed = 0;
  let completed = 0;
  const total = CHILD_PACK_ASSETS.length + 1;

  for (let index = 0; index < CHILD_PACK_ASSETS.length; index += 6) {
    const batch = CHILD_PACK_ASSETS.slice(index, index + 6);
    await Promise.all(batch.map(async (asset) => {
      try {
        const response = await cacheFirst(
          ASSET_CACHE,
          new Request(url(`.${asset}`), { credentials: "same-origin" }),
        );
        if (response.ok) saved++;
        else failed++;
      } catch {
        failed++;
      }
    }));
    completed += batch.length;
    port?.postMessage({
      type: "CHILD_PACK_PROGRESS",
      progress: {
        completed,
        total,
        saved,
        failed,
      },
    });
  }

  if (await prefetchAlphabetData()) saved++;
  else failed++;
  port?.postMessage({
    type: "CHILD_PACK_PROGRESS",
    progress: { completed: total, total, saved, failed },
  });
  return { saved, failed, total };
}

async function lessonNetworkFirst(request) {
  const cache = await caches.open(LESSON_CACHE);
  try {
    const response = await fetch(request);
    const approved = response && response.headers.get("x-makenna-offline-lesson") === "1";
    if (response && response.ok && approved && !response.headers.has("set-cookie")) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    return Response.error();
  }
}

async function prefetchLesson(lessonId) {
  if (typeof lessonId !== "string" || !/^[a-zA-Z0-9_-]{1,120}$/.test(lessonId)) return false;
  const request = new Request(url(`./api/offline/lessons/${encodeURIComponent(lessonId)}`), {
    credentials: "include",
    cache: "no-store",
  });
  const response = await lessonNetworkFirst(request);
  return response.ok;
}

async function prefetchAssets(assets) {
  if (!Array.isArray(assets)) return 0;
  let cached = 0;
  for (const asset of assets.slice(0, 40)) {
    if (typeof asset !== "string" || !asset.startsWith("/") || asset.startsWith("/api/")) continue;
    try {
      await cacheFirst(ASSET_CACHE, new Request(url(`.${asset}`), { credentials: "same-origin" }));
      cached += 1;
    } catch {
      // An unavailable illustration must not block the rest of the lesson.
    }
  }
  return cached;
}

async function clearLessonCache() {
  await caches.delete(LESSON_CACHE);
}

async function getOfflineStatus() {
  let lessonCount = 0;
  try {
    const cache = await caches.open(LESSON_CACHE);
    const requests = await cache.keys();
    lessonCount = requests.filter((request) => new URL(request.url).pathname.startsWith(LESSON_PREFIX)).length;
  } catch {
    lessonCount = 0;
  }
  const childPack = await getChildPackStatus();
  return { lessonCount, childPack, version: VERSION };
}

function openQueueDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(QUEUE_DB_NAME, QUEUE_DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(QUEUE_STORE)) {
        const store = database.createObjectStore(QUEUE_STORE, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt");
        store.createIndex("idempotencyKey", "idempotencyKey", { unique: true });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open queue"));
  });
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Queue request failed"));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error("Queue transaction failed"));
    transaction.onabort = () => reject(transaction.error || new Error("Queue transaction aborted"));
  });
}

async function listPendingSubmissions() {
  const database = await openQueueDatabase();
  try {
    const transaction = database.transaction(QUEUE_STORE, "readonly");
    const records = await requestResult(transaction.objectStore(QUEUE_STORE).getAll());
    return records.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  } finally {
    database.close();
  }
}

async function putSubmission(database, record) {
  const transaction = database.transaction(QUEUE_STORE, "readwrite");
  transaction.objectStore(QUEUE_STORE).put(record);
  await transactionDone(transaction);
}

async function removeSubmission(database, id) {
  const transaction = database.transaction(QUEUE_STORE, "readwrite");
  transaction.objectStore(QUEUE_STORE).delete(id);
  await transactionDone(transaction);
}

async function freshCsrfToken() {
  const response = await fetch(url("./api/auth/csrf"), { method: "GET", credentials: "include", cache: "no-store" });
  if (!response.ok) return null;
  const body = await response.json().catch(() => ({}));
  return body.csrfToken || null;
}

async function notifyClients(message) {
  const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of windows) {
    client.postMessage(message);
  }
}

async function syncPendingQueueInWorker() {
  const result = { sent: 0, failed: 0, blocked: 0, syncedLessons: [] };
  if (!self.registration.active) return result;
  const pending = await listPendingSubmissions();
  if (pending.length === 0) {
    await notifyClients({ type: "PWA_SYNC_RESULT", detail: result });
    return result;
  }
  const database = await openQueueDatabase();
  try {
    const now = Date.now();
    for (const record of pending) {
      if (record.blocked) {
        result.blocked += 1;
        continue;
      }
      const maxAge = String(record.url || "").startsWith("/api/child/daily-learning/") ? MAX_DAILY_ACTIVITY_AGE_MS : MAX_AGE_MS;
      if (now - (record.createdAt || 0) > maxAge) {
        await removeSubmission(database, record.id);
        continue;
      }
      const token = await freshCsrfToken();
      if (!token) {
        result.blocked += 1;
        await putSubmission(database, { ...record, blocked: true, lastError: "Sign in again to synchronise this answer." });
        break;
      }
      try {
        const response = await fetch(new URL(record.url, ROOT).toString(), {
          method: record.method || "POST",
          credentials: "include",
          cache: "no-store",
          headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
          body: JSON.stringify(record.body || {}),
        });
        if (response.ok) {
          const lessonResponse = record.kind === "lesson" ? await response.clone().json().catch(() => undefined) : undefined;
          await removeSubmission(database, record.id);
          result.sent += 1;
          if (record.kind === "lesson") {
            result.syncedLessons.push({
              id: record.id,
              url: record.url,
              progressPercent: typeof record.body?.progressPercent === "number" ? record.body.progressPercent : 100,
              response: lessonResponse,
            });
          }
          continue;
        }
        if (response.status === 401 || response.status === 403) {
          await putSubmission(database, { ...record, blocked: true, lastAttemptAt: now, lastError: "Sign in again to synchronise this answer." });
          result.blocked += 1;
          break;
        }
        await putSubmission(database, { ...record, attempts: (record.attempts || 0) + 1, lastAttemptAt: now, lastError: `Server returned ${response.status}.`, blocked: (record.attempts || 0) + 1 >= 5 });
        result.failed += 1;
      } catch {
        await putSubmission(database, { ...record, attempts: (record.attempts || 0) + 1, lastAttemptAt: now, lastError: "Connection lost while synchronising." });
        result.failed += 1;
        break;
      }
    }
  } finally {
    database.close();
  }
  await notifyClients({ type: "PWA_SYNC_RESULT", detail: result });
  return result;
}

/** Removes authenticated child pages after sign-out; shared shell stays cached. */
async function clearChildPages() {
  const cache = await caches.open(SHELL_CACHE);
  const requests = await cache.keys();
  let removed = 0;
  for (const request of requests) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/child/") && pathname !== "/child/login") {
      if (await cache.delete(request)) removed++;
    }
  }
  return removed;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.all(
        PRECACHE.map(async (path) => {
          try {
            await cache.add(new Request(path, { cache: "reload" }));
          } catch {
            // Offline-first install still succeeds if one shell resource is unavailable.
          }
        }),
      );
      // Do not skipWaiting here; the page will prompt and send SKIP_WAITING.
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => !CACHE_NAMES.includes(name)).map((name) => caches.delete(name)));
      await clients.claim();
      const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) client.postMessage({ type: "UPDATE_READY" });
    })(),
  );
});

self.addEventListener("periodicsync", (event) => {
  if (event.tag === "makenna-update") event.waitUntil(self.registration.update());
  if (event.tag === QUEUE_SYNC_TAG) event.waitUntil(syncPendingQueueInWorker());
});

self.addEventListener("sync", (event) => {
  if (event.tag === QUEUE_SYNC_TAG) event.waitUntil(syncPendingQueueInWorker());
});

self.addEventListener("message", (event) => {
  const message = event.data && typeof event.data === "object" ? event.data : {};
  let work = Promise.resolve();

  if (message.type === "SKIP_WAITING") {
    work = self.skipWaiting();
  } else if (message.type === "CHECK_FOR_UPDATES") {
    work = self.registration.update();
  } else if (message.type === "PREFETCH_LESSON") {
    work = prefetchLesson(message.lessonId);
  } else if (message.type === "PREFETCH_ASSETS") {
    work = prefetchAssets(message.assets);
  } else if (message.type === "CLEAR_LESSON_CACHE") {
    work = clearLessonCache();
  } else if (message.type === "CLEAR_CHILD_PAGES") {
    work = clearChildPages();
  } else if (message.type === "PREFETCH_CHILD_PACK") {
    work = prefetchChildPack(event.ports?.[0]);
  } else if (message.type === "CHILD_PACK_STATUS") {
    work = getChildPackStatus();
  } else if (message.type === "GET_OFFLINE_STATUS") {
    work = getOfflineStatus();
  } else if (message.type === "SYNC_PENDING") {
    work = syncPendingQueueInWorker();
  }

  event.waitUntil(
    work.then((result) => {
      event.ports?.[0]?.postMessage({ ok: true, result });
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) return;
  if (requestUrl.pathname === "/sw.js") return;
  if (isSensitive(requestUrl.pathname)) return;
  if (request.headers.has("authorization")) return;

  if (requestUrl.pathname.startsWith(LESSON_PREFIX)) {
    event.respondWith(lessonNetworkFirst(request));
    return;
  }

  /* Alphabet learning API - network-first with cache fallback */
  if (isAlphabetApi(requestUrl.pathname) && request.method === "GET") {
    event.respondWith(alphabetNetworkFirst(request));
    return;
  }

  if (requestUrl.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(ASSET_CACHE, request));
    return;
  }

  if (isCacheableAsset(requestUrl.pathname)) {
    event.respondWith(cacheFirst(ASSET_CACHE, request));
    return;
  }

  if (request.mode === "navigate") {
    if (isPublicShell(requestUrl.pathname)) {
      event.respondWith(networkFirstShell(request));
    } else if (isAlphabetPage(requestUrl.pathname)) {
      /* ABC Learning World pages - network-first with offline shell fallback */
      event.respondWith(
        networkFirstShell(request)
      );
    } else {
      event.respondWith(
        fetch(request).catch(async () => {
          const cache = await caches.open(SHELL_CACHE);
          return (await cache.match(OFFLINE_FALLBACK)) || Response.error();
        }),
      );
    }
    return;
  }

    if (isPublicShell(requestUrl.pathname)) {
    event.respondWith(networkFirstShell(request));
  }
});

self.addEventListener("push", (event) => {
  let payload = { title: "MAKENNA LAB", body: "You have a new notification.", url: "/student/notifications", tag: "makenna" };
  try {
    if (event.data) payload = { ...payload, ...event.data.json() };
  } catch {
    try {
      payload.body = event.data?.text() ?? payload.body;
    } catch {
      // Keep the default payload.
    }
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/favicon-32.png",
      tag: payload.tag,
      data: { url: payload.url },
      renotify: true,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawTarget = (event.notification.data && event.notification.data.url) || "/student/notifications";
  const targetUrl = new URL(rawTarget, self.location.origin).toString();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client) {
            try {
              await client.navigate(targetUrl);
            } catch {
              // ignore navigate failures (some clients disallow); focus still happened
            }
          }
          client.postMessage({ type: "PLAY_SOUND", name: "notify" });
          client.postMessage({ type: "NOTIFICATION_OPEN", url: targetUrl });
          return;
        }
      }
      await self.clients.openWindow(targetUrl);
    })(),
  );
});

