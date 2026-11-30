/* MAKENNA LAB service worker — app shell, approved lesson cache, safe sync. */
/* global self, caches, clients, fetch */

const VERSION = "makenna-lab-pwa-v14";
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;
const LESSON_CACHE = `${VERSION}-lessons`;
const ALPHABET_CACHE = `${VERSION}-alphabet`;
const CACHE_NAMES = [SHELL_CACHE, ASSET_CACHE, LESSON_CACHE, ALPHABET_CACHE];

const ROOT = self.registration.scope;
const url = (path) => new URL(path, ROOT).toString();

const PRECACHE = [
  url("./"),
  url("./login"),
  url("./contact"),
  url("./offline"),
  url("./offline/lessons"),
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
  url("./child/abc-learning/tracing"),
  url("./child/abc-learning/vocabulary"),
  url("./child/abc-learning/games"),
  url("./child/abc-learning/progress"),
  url("./child/abc-learning/rewards"),
];

const OFFLINE_FALLBACK = url("./offline");
const LESSON_PREFIX = "/api/offline/lessons/";
const ALPHABET_API_PREFIX = "/api/learning/";

/** Check if URL is an alphabet learning page */
function isAlphabetPage(pathname) {
  return pathname.startsWith("/child/abc-learning");
}

/** Check if URL is an alphabet API call (letters, progress, rewards) */
function isAlphabetApi(pathname) {
  return pathname.startsWith(ALPHABET_API_PREFIX);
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

/** Prefetch all alphabet content (letters API + audio/image assets) into the alphabet cache */
async function prefetchAlphabetContent() {
  try {
    const lettersRequest = new Request(url("./api/learning/letters"), {
      credentials: "include",
      cache: "no-store",
    });
    const response = await fetch(lettersRequest);
    if (!response.ok) return false;

    const cache = await caches.open(ALPHABET_CACHE);
    await cache.put(lettersRequest, response.clone());

    const data = await response.json();
    const letters = data.letters || [];
    let assetsCached = 0;

    for (const letter of letters) {
      for (const example of (letter.examples || [])) {
        if (example.imageUrl) {
          try {
            const imgReq = new Request(url(`.${example.imageUrl}`), { credentials: "same-origin" });
            const imgResp = await fetch(imgReq);
            if (imgResp.ok) {
              await cache.put(imgReq, imgResp.clone());
              assetsCached++;
            }
          } catch { /* Skip unavailable assets */ }
        }
        if (example.audioUrl) {
          try {
            const audioReq = new Request(url(`.${example.audioUrl}`), { credentials: "same-origin" });
            const audioResp = await fetch(audioReq);
            if (audioResp.ok) {
              await cache.put(audioReq, audioResp.clone());
              assetsCached++;
            }
          } catch { /* Skip unavailable assets */ }
        }
      }
    }
    return { letters: letters.length, assets: assetsCached };
  } catch {
    return false;
  }
}

function isSensitive(pathname) {
  if (pathname.startsWith("/api/auth/")) return true;
  if (pathname.startsWith("/api/parent/")) return true;
  if (pathname.startsWith("/api/developer/")) return true;
  if (pathname.startsWith("/api/student/")) return true;
  if (pathname.startsWith("/api/children")) return true;
  if (pathname.startsWith("/admin-setup") || pathname.startsWith("/mfa")) return true;
  if (pathname.startsWith("/parent/") || pathname.startsWith("/developer/")) return true;
  if (pathname.startsWith("/dashboard")) return true;
  if (pathname.startsWith("/student/")) return true;
  return false;
}

function isCacheableAsset(pathname) {
  if (pathname.startsWith("/api/")) return false;
  return /\.(?:png|jpe?g|webp|avif|svg|gif|ico|woff2?)$/i.test(pathname);
}

function isPublicShell(pathname) {
  return (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/contact" ||
    pathname === "/offline" ||
    pathname === "/offline/lessons" ||
    pathname === "/install" ||
    pathname === "/manifest.webmanifest" ||
    pathname.startsWith("/offline/lessons/")
  );
}

async function cacheFirst(cacheName, request) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && response.ok) await cache.put(request, response.clone());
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
      await self.skipWaiting();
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
  } else if (message.type === "PREFETCH_ALPHABET") {
    work = prefetchAlphabetContent();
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

  /* Alphabet learning API – network-first with cache fallback */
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
      /* ABC Learning World pages – network-first with offline shell fallback */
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
  const targetUrl = (event.notification.data && event.notification.data.url) || "/student/notifications";
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client) await client.navigate(targetUrl);
          client.postMessage({ type: "PLAY_SOUND", name: "notify" });
          return;
        }
      }
      await self.clients.openWindow(targetUrl);
    })(),
  );
});
