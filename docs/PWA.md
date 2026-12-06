# MAKENNA LAB PWA (Phase 12)

## Entry points

- **Website visit:** `/` opens the public landing page.
- **Home-screen launch:** the manifest `start_url` is `/student/login?pwa=1`. A branded 10-second splash using `public/logo/Makenna Lab Learning Emblem-1.png` precedes the student sign-in form. The query flag is only set by the installed app, so normal website visits are unaffected.
- **Install guide:** `/install` detects Chromium's `beforeinstallprompt` and provides iOS ShareSheet instructions.

## What is cached

The service worker (`public/sw.js`) caches only:

- the public app shell (`/`, `/login`, `/student/login`, `/child/login`, `/offline`, `/offline/tutor`, `/offline/lessons`, `/install`, `/manifest.webmanifest`);
- static build assets, branded icons, public images and audio clips (including media fetched with HTTP Range requests, which are proxied but never stored as partial responses);
- authenticated child learning pages, so a child can keep playing offline;
- approved lesson payloads explicitly requested with **Save for offline**;
- public lesson illustration URLs that are same-origin and not authenticated API routes.

It never caches `/api/auth/*`, `/api/student/*`, `/api/parent/*`, `/api/developer/*`, `/admin-setup`, `/mfa`, `/dashboard`, authenticated student/parent/developer pages, `Set-Cookie` responses, or any request carrying an `Authorization` header. Cached child pages are removed from the service-worker cache on child sign-out, so the next learner cannot open the previous child's page offline. The offline lesson endpoint strips progress, XP, curriculum IDs, exercise answer keys and authenticated resource URLs, and returns `Cache-Control: private, no-store`; only the service worker explicitly stores the sanitized body.

## Offline learning and sync

- The **Save for offline** button asks the service worker to fetch and cache `/api/offline/lessons/[id]`.
- `/offline/lessons?id=[id]` reads the cached payload through the service worker and works offline.
- `/offline/tutor` serves the offline deterministic tutor, which answers only from cached approved lessons and keeps chats local to the device. See `docs/AI_OFFLINE.md`.
- Quiz and game submissions that fail because the network is down are queued in IndexedDB by `src/lib/pwa/offline-queue.ts`. Only server-owned `/api/student/quizzes/...` and `/api/student/games/...` submit endpoints are allowed.
- The queue refuses credential-like fields, caps body size, uses stable idempotency keys and obtains a fresh CSRF token on replay. Replayed answers are regraded by the existing Phase 11 server services; duplicate replays return stored results with zero additional XP or stars.
- Reconnect, page focus and visibility changes trigger automatic replay and service-worker update checks. Logging out clears the queue.

## Accessibility and performance

- Keyboard focus rings, screen-reader labels, `aria-current`, `aria-expanded`, safe-area bottom navigation and `prefers-reduced-motion` support are included.
- Critical images use Next Image; non-critical media should be lazily loaded. The service worker uses cache-first for immutable assets and network-first with an offline fallback for public shell pages.

## Tests

```bash
npm run test:pwa            # manifest, icons, cache policy and integration static checks
npm run test:pwa:http       # requires a running server at TEST_BASE_URL (default http://localhost:3100)
npm run test:pwa:lighthouse # optional Lighthouse run against localhost:3100
```
