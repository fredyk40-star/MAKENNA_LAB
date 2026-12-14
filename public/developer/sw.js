/* Online-only worker for the separately installed developer portal. */
/* global self, clients, fetch */

const OFFLINE_PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#0f172a">
    <title>Connection required · Makenna Dev</title>
    <style>
      body { align-items: center; background: #0f172a; color: #f8fafc; display: flex; font: 16px system-ui, sans-serif; justify-content: center; margin: 0; min-height: 100vh; padding: 24px; text-align: center; }
      main { max-width: 28rem; }
      button { background: #f8fafc; border: 0; border-radius: 999px; color: #0f172a; cursor: pointer; font: inherit; font-weight: 700; margin-top: 16px; padding: 12px 22px; }
    </style>
  </head>
  <body>
    <main>
      <h1>Internet connection required</h1>
      <p>The developer workspace is online-only. Reconnect, then try again.</p>
      <button onclick="location.reload()">Try again</button>
    </main>
  </body>
</html>`;

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" && request.method !== "HEAD") return;
  if (new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(request, { cache: "no-store" }).catch(() => {
      if (request.mode === "navigate") {
        return new Response(OFFLINE_PAGE, {
          status: 503,
          headers: {
            "Cache-Control": "no-store",
            "Content-Type": "text/html; charset=utf-8",
          },
        });
      }
      return Response.error();
    }),
  );
});
