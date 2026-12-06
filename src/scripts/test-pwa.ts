import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

const root = process.cwd();
const read = (relativePath: string) => readFile(path.join(root, relativePath), "utf8");
const exists = async (relativePath: string) => {
  try {
    await readFile(path.join(root, relativePath));
    return true;
  } catch {
    return false;
  }
};

async function main() {
  const manifest = JSON.parse(await read("src/app/manifest.webmanifest")) as {
    name: string;
    short_name: string;
    start_url: string;
    scope: string;
    display: string;
    background_color: string;
    theme_color: string;
    icons: Array<{ src: string; sizes: string; purpose?: string }>;
    shortcuts: Array<{ url: string }>;
    screenshots: Array<{ src: string; sizes: string; type: string }>;
  };

  assert.equal(manifest.name, "MAKENNA LAB");
  assert.equal(manifest.short_name, "Makenna");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.scope, "/");
  assert.match(manifest.start_url, /^\/student\/login\?pwa=1$/);
  assert.equal(manifest.background_color, "#050816");
  assert.equal(manifest.theme_color, "#0A0618");
  assert.ok(manifest.icons.some((icon) => icon.sizes === "192x192"));
  assert.ok(manifest.icons.some((icon) => icon.sizes === "512x512"));
  assert.ok(manifest.icons.some((icon) => icon.purpose === "maskable"));
  assert.ok(manifest.shortcuts.some((shortcut) => shortcut.url.includes("/student/login")));

  for (const [file, size] of [
    ["public/icons/icon-192.png", 192],
    ["public/icons/icon-512.png", 512],
    ["public/icons/apple-touch-icon.png", 180],
  ] as const) {
    const metadata = await sharp(path.join(root, file)).metadata();
    assert.equal(metadata.width, size, `${file} width`);
    assert.equal(metadata.height, size, `${file} height`);
    assert.equal(metadata.format, "png");
  }

  assert.ok(manifest.screenshots.length >= 2, "manifest must describe install screenshots");
  for (const screenshot of manifest.screenshots) {
    const [width, height] = screenshot.sizes.split("x").map(Number);
    const metadata = await sharp(path.join(root, `public${screenshot.src}`)).metadata();
    assert.equal(metadata.width, width, `${screenshot.src} width`);
    assert.equal(metadata.height, height, `${screenshot.src} height`);
    assert.equal(metadata.format, screenshot.type.replace("image/", ""));
  }

  const sw = await read("public/sw.js");
  for (const required of [
    "isSensitive",
    'pathname.startsWith("/api/auth/")',
    'pathname.startsWith("/api/parent/")',
    'pathname.startsWith("/api/developer/")',
    'pathname.startsWith("/api/student/")',
    'pathname === "/api/learning/progress" || pathname === "/api/learning/rewards"',
    'pathname.startsWith("/child/customize")',
    'message.type === "PREFETCH_CHILD_PACK"',
    'message.type === "CHILD_PACK_STATUS"',
    'type: "CHILD_PACK_PROGRESS"',
    'const total = CHILD_PACK_ASSETS.length + 1',
    "x-makenna-offline-lesson",
    "request.headers.has(\"range\")",
    "CLEAR_CHILD_PAGES",
    'url("./student/login")',
    'url("./student/login?pwa=1")',
    'if (pathname === "/student/login") return false;',
    'pathname === "/student/login"',
    'pathname === "/child/login"',
    'url("./offline")',
    'url("./contact")',
    'url("./child/abc-learning/read-along")',
    'url("./child/culture")',
    'url("./child/discovery")',
    'url("./child/123-numbers/matching")',
    'url("./child/123-numbers/compare")',
    'url("./child/123-numbers/operations")',
    'url("./child/123-numbers/patterns")',
    'url("./child/123-numbers/shapes-measurement")',
    'url("./child/123-numbers/everyday")',
    'url("./child/123-numbers/games")',
    'url("./child/123-numbers/practice")',
    'url("./child/123-numbers/practice?mission=1")',
    'url("./child/123-numbers/progress")',
    'url("./child/123-numbers/rewards")',
    'pathname.startsWith("/student/")',
    'event.tag === "makenna-update"',
    "skipWaiting",
  ]) {
    assert.ok(sw.includes(required), `service worker must contain ${required}`);
  }
  for (const forbidden of ["makenna_session", "makenna_child_session", "makenna_csrf"]) {
    assert.ok(!sw.includes(forbidden), `service worker must not reference ${forbidden}`);
  }
  const wordBlock = sw.match(/const CHILD_PACK_WORDS = \[([\s\S]*?)\];/)?.[1];
  assert.ok(wordBlock, "child offline pack must define its public asset list");
  const packWords = [...wordBlock.matchAll(/"([a-z]+)"/g)].map((match) => match[1]!);
  assert.equal(packWords.length, 52, "offline pack must include the complete public word asset set");
  for (const word of packWords) {
    assert.ok(await exists(`public/images/${word}.png`), `offline pack image exists for ${word}`);
    assert.ok(await exists(`public/audio/${word}.mp3`), `offline pack audio exists for ${word}`);
  }

  assert.ok(
    (await read("src/lib/pwa/child-cache.ts")).includes("CLEAR_CHILD_PAGES"),
    "child page cache must be cleared from the client on sign-out",
  );
  assert.ok(
    (await read("src/components/child/ChildLogoutButton.tsx")).includes("clearCachedChildPages"),
    "child sign-out must clear cached child pages",
  );

  const queue = await read("src/lib/pwa/offline-queue.ts");
  for (const required of [
    "FORBIDDEN_KEYS",
    "freshCsrfToken",
    "/api/student/quizzes/",
    "/api/student/games/",
    "/api/child/daily-learning/",
    "MAX_DAILY_ACTIVITY_AGE_MS",
    "clearPendingSubmissions",
  ]) {
    assert.ok(queue.includes(required), `offline queue must contain ${required}`);
  }
  assert.ok(!queue.includes("localStorage.setItem"), "queue must not persist credentials in localStorage");

  const apiRoute = await read("src/app/api/offline/lessons/[id]/route.ts");
  assert.ok(apiRoute.includes("X-Makenna-Offline-Lesson"));
  assert.ok(apiRoute.includes("private, no-store"));
  for (const forbidden of ["progressPercent", "xpAwarded", "expectedAnswer", "curriculumId"]) {
    assert.ok(!apiRoute.includes(forbidden), `offline lesson response must omit ${forbidden}`);
  }

  const splash = await read("src/components/pwa/PwaSplash.tsx");
  assert.ok(splash.includes("10_000"));
  assert.ok(splash.includes("/logo/Makenna Lab Learning Emblem-1.png"));

  const loginPage = await read("src/app/student/login/page.tsx");
  assert.ok(loginPage.includes("PwaSplash"));
  assert.ok(loginPage.includes('pwa === "1"'));

  const landingPage = await read("src/app/page.tsx");
  assert.ok(landingPage.includes("Navbar"));
  assert.ok(!landingPage.includes("PwaSplash"));

  const layout = await read("src/app/layout.tsx");
  assert.ok(layout.includes("appleWebApp"));
  assert.ok(layout.includes("themeColor"));
  assert.ok(layout.includes("viewportFit: \"cover\""));
  assert.ok(layout.includes("statusBarStyle: \"black-translucent\""));
  assert.ok(layout.includes("PwaRuntime"));

  const css = await read("src/app/globals.css");
  assert.ok(css.includes("--makenna-safe-top: env(safe-area-inset-top, 0px)"));
  assert.ok(css.includes("--makenna-safe-bottom: env(safe-area-inset-bottom, 0px)"));
  // The safe area belongs on shells/headers, never on body: body padding would
  // double up with min-h-screen children and create extra scroll.
  assert.ok(!css.includes("padding-top: var(--makenna-safe-top)"));
  assert.ok(css.includes("prefers-reduced-motion"));
  assert.ok(css.includes("--theme-pearl-ink"));
  assert.ok(css.includes("--theme-graphite-ice"));
  assert.ok(css.includes("--theme-asphalt-olive"));

  const nav = await read("src/components/student/StudentNav.tsx");
  assert.ok(nav.includes('aria-current={active ? "page" : undefined}'));
  assert.ok(nav.includes("--makenna-safe-bottom"));

  const navbar = await read("src/components/shared/Navbar.tsx");
  assert.ok(navbar.includes('href: "/contact"'));
  assert.ok(navbar.includes("/api/auth/session-state"));
  assert.ok(!navbar.includes('href: "#contact"'));
  assert.ok(navbar.includes("pt-[var(--makenna-safe-top)]"));

  const studentTopBar = await read("src/components/student/StudentTopBar.tsx");
  assert.ok(studentTopBar.includes("pt-[var(--makenna-safe-top)]"));

  const shellPaths = [
    "src/app/page.tsx",
    "src/app/contact/page.tsx",
    "src/components/auth/AuthShell.tsx",
    "src/components/parent/ParentShell.tsx",
    "src/components/student/StudentShell.tsx",
    "src/components/developer/DeveloperShell.tsx",
    "src/components/shared/SimplePage.tsx",
  ];
  for (const shellPath of shellPaths) {
    const shell = await read(shellPath);
    assert.ok(shell.includes("pt-[var(--makenna-safe-top)]"), `${shellPath} must reserve the top safe area`);
  }

  const developerNav = await read("src/components/developer/DeveloperNav.tsx");
  assert.ok(developerNav.includes("var(--makenna-safe-bottom)"));

  const pwaSplashComponent = await read("src/components/pwa/PwaSplash.tsx");
  assert.ok(pwaSplashComponent.includes("pt-[var(--makenna-safe-top)]"));
  assert.ok(pwaSplashComponent.includes("pb-[var(--makenna-safe-bottom)]"));

  const contactPage = await read("src/app/contact/page.tsx");
  assert.ok(contactPage.includes("ContactForm"));
  assert.ok(contactPage.includes('id="office"'));

  const layoutWithToast = await read("src/app/layout.tsx");
  assert.ok(layoutWithToast.includes("ToastProvider"));
  assert.ok(css.includes("(pointer: coarse)"));
  assert.ok(css.includes("font-size: 16px !important"));

  const config = await read("next.config.ts");
  assert.ok(config.includes('source: "/sw.js"'));
  assert.ok(config.includes('value: "private, no-store"'));

  console.log("PWA static checks passed.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
