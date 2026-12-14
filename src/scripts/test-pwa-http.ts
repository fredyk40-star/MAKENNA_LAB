import assert from "node:assert/strict";

const baseUrl = (process.env.TEST_BASE_URL ?? "http://localhost:3100").replace(/\/$/, "");

type Check = { path: string; expected?: number };

async function fetchText(check: Check): Promise<{ response: Response; body: string }> {
  const response = await fetch(`${baseUrl}${check.path}`, { redirect: "manual" });
  assert.equal(
    response.status,
    check.expected ?? 200,
    `${check.path} returned ${response.status}`,
  );
  return { response, body: await response.text() };
}

async function main() {
  const manifest = await fetchText({ path: "/manifest.webmanifest" });
  assert.match(manifest.response.headers.get("content-type") ?? "", /manifest\+json|json/i);
  const parsed = JSON.parse(manifest.body) as { start_url: string; display: string };
  assert.equal(parsed.start_url, "/student/login?pwa=1");
  assert.equal(parsed.display, "standalone");

  const developerManifest = await fetchText({ path: "/developer/manifest.webmanifest" });
  assert.match(
    developerManifest.response.headers.get("content-type") ?? "",
    /manifest\+json|json/i,
  );
  const developerApp = JSON.parse(developerManifest.body) as {
    start_url: string;
    scope: string;
  };
  assert.equal(developerApp.start_url, "/developer/login");
  assert.equal(developerApp.scope, "/developer/");

  const developerLogin = await fetchText({ path: "/developer/login" });
  assert.match(
    developerLogin.body,
    /<link rel="manifest" href="\/developer\/manifest\.webmanifest"/,
  );

  const worker = await fetchText({ path: "/sw.js" });
  assert.match(worker.response.headers.get("service-worker-allowed") ?? "", /^\/$/);
  assert.match(worker.response.headers.get("cache-control") ?? "", /must-revalidate|no-cache/i);
  assert.ok(worker.body.includes('pathname.startsWith("/api/student/")'));
  assert.ok(worker.body.includes("x-makenna-offline-lesson"));

  for (const route of ["/", "/offline", "/install", "/offline/lessons", "/login", "/contact"]) {
    await fetchText({ path: route });
  }

  // Student sign-in is public, and PWA launches retain the branded splash.
  const splash = await fetchText({ path: "/student/login?pwa=1" });
  assert.ok(splash.body.includes("Warming up your learning lab"), "splash progress indicator must render");
  assert.ok(splash.body.includes("makenna-splash"), "splash progress indicator must render");

  const website = await fetchText({ path: "/" });
  assert.ok(website.body.includes("MAKENNA"), "website visit must still show the landing page");
  assert.match(website.body, /viewport-fit=cover/, "landing page must opt into safe-area insets");
  assert.match(splash.body, /viewport-fit=cover/, "PWA sign-in must opt into safe-area insets");

  const icon = await fetch(`${baseUrl}/icons/icon-192.png`);
  assert.equal(icon.status, 200);
  assert.match(icon.headers.get("content-type") ?? "", /image\/png/);

  const sensitive = await fetch(`${baseUrl}/api/student/me`, { redirect: "manual" });
  assert.ok(sensitive.status === 307 || sensitive.status === 401);
  assert.match(sensitive.headers.get("cache-control") ?? "", /no-store/i);

  console.log(`PWA HTTP checks passed against ${baseUrl}.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
