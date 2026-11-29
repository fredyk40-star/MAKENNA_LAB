import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

const root = process.cwd();
const read = (relativePath: string) => readFile(path.join(root, relativePath), "utf8");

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

  const sw = await read("public/sw.js");
  for (const required of [
    "isSensitive",
    'pathname.startsWith("/api/auth/")',
    'pathname.startsWith("/api/parent/")',
    'pathname.startsWith("/api/developer/")',
    'pathname.startsWith("/api/student/")',
    "x-makenna-offline-lesson",
    'url("./offline")',
    'url("./contact")',
    'pathname.startsWith("/student/")',
    'event.tag === "makenna-update"',
    "skipWaiting",
  ]) {
    assert.ok(sw.includes(required), `service worker must contain ${required}`);
  }
  for (const forbidden of ["makenna_session", "makenna_child_session", "makenna_csrf"]) {
    assert.ok(!sw.includes(forbidden), `service worker must not reference ${forbidden}`);
  }

  const queue = await read("src/lib/pwa/offline-queue.ts");
  for (const required of [
    "FORBIDDEN_KEYS",
    "freshCsrfToken",
    "/api/student/quizzes/",
    "/api/student/games/",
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
