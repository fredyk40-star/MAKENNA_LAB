import { chromium } from "playwright";

const base = "http://localhost:3100";
const browser = await chromium.launch();
const context = await browser.newContext({ serviceWorkers: "allow" });
await context.addInitScript(() => {
  window.__makennaLoads = (window.__makennaLoads || 0) + 1;
});
const page = await context.newPage();
const consoleErrors = [];
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text());
});
page.on("pageerror", (error) => consoleErrors.push(String(error)));

await page.goto(`${base}/student/login?pwa=1`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
  timeout: 90_000,
});
await page.waitForTimeout(4_000);

const registration = await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return reg ? { scope: reg.scope, active: Boolean(reg.active) } : null;
});
const cachesBefore = await page.evaluate(async () => {
  const names = await caches.keys();
  const shellName = names.find((name) => name.endsWith("-shell"));
  const shell = shellName ? await caches.open(shellName) : null;
  const keys = shell ? (await shell.keys()).map((request) => new URL(request.url).pathname) : [];
  return {
    names,
    shellCount: keys.length,
    hasStudentLogin: keys.includes("/student/login"),
    hasChildLogin: keys.includes("/child/login"),
    hasChildLearning: keys.some((path) => path.startsWith("/child/abc-learning")),
    hasOffline: keys.includes("/offline"),
  };
});
const loads = await page.evaluate(() => window.__makennaLoads);
const range = await page.evaluate(async () => {
  const response = await fetch("/audio/apple.mp3", { headers: { Range: "bytes=0-99" } });
  const buffer = await response.arrayBuffer();
  return { status: response.status, bytes: buffer.byteLength };
});

const cleanup = await page.evaluate(async () => {
  const names = await caches.keys();
  const shellName = names.find((name) => name.endsWith("-shell"));
  const shell = await caches.open(shellName);
  await shell.put(new Request("/child/secret-page"), new Response("private"));
  const worker = (await navigator.serviceWorker.getRegistration("/")).active;
  const removed = await new Promise((resolve) => {
    const channel = new MessageChannel();
    const timeout = setTimeout(() => resolve("timeout"), 5_000);
    channel.port1.onmessage = (event) => {
      clearTimeout(timeout);
      resolve(event.data?.result);
    };
    worker.postMessage({ type: "CLEAR_CHILD_PAGES" }, [channel.port2]);
  });
  const remaining = (await shell.keys()).map((request) => new URL(request.url).pathname);
  return {
    removed,
    secretStillCached: remaining.includes("/child/secret-page"),
    childLoginStillCached: remaining.includes("/child/login"),
  };
});

await context.setOffline(true);
let offlineLogin = "navigation-failed";
try {
  await page.goto(`${base}/student/login`, { waitUntil: "domcontentloaded", timeout: 30_000 });
  offlineLogin = (await page.locator("body").innerText()).slice(0, 120).replace(/\s+/g, " ");
} catch (error) {
  offlineLogin = `failed: ${error.message}`;
}
let offlineLanding = "navigation-failed";
try {
  await page.goto(`${base}/offline`, { waitUntil: "domcontentloaded", timeout: 30_000 });
  offlineLanding = (await page.locator("body").innerText()).slice(0, 80).replace(/\s+/g, " ");
} catch (error) {
  offlineLanding = `failed: ${error.message}`;
}
await context.setOffline(false);

console.log(JSON.stringify({
  registration,
  cachesBefore,
  loadsAfterFirstVisit: loads,
  range,
  cleanup,
  offlineLogin,
  offlineLanding,
  consoleErrors: consoleErrors.slice(0, 8),
}, null, 2));

await browser.close();
