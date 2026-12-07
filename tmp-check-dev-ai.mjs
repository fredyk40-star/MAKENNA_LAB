import { chromium } from "playwright";
const token = process.argv[2];
const pages = ["/developer/ai-review", "/developer/ai-studio", "/developer/ai-evaluation", "/developer/ai-tutor"];
const browser = await chromium.launch();
const context = await browser.newContext();
await context.addCookies([{ name: "makenna_session", value: token, domain: "localhost", path: "/", httpOnly: true, sameSite: "Lax" }]);
for (const path of pages) {
  const page = await context.newPage();
  const logs = [];
  page.on("console", (m) => { if (m.type() === "error") logs.push(`[console] ${m.text()}`); });
  page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
  page.on("response", (r) => { if (r.status() >= 400) logs.push(`[http ${r.status()}] ${r.url()}`); });
  let status = "ERR";
  try {
    const res = await page.goto("http://localhost:3100" + path, { waitUntil: "networkidle", timeout: 120000 });
    status = res?.status();
  } catch (e) { logs.push(`[goto] ${e.message}`); }
  await page.waitForTimeout(1500);
  const alerts = await page.locator('[role="alert"]').allInnerTexts().catch(() => []);
  console.log(`\n=== ${path} STATUS ${status} ALERTS ${JSON.stringify(alerts.filter(Boolean))}`);
  for (const l of logs) console.log(l);
  await page.close();
}
await browser.close();
