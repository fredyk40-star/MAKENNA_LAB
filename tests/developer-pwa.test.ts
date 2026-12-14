import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import sharp from "sharp";

import manifest from "../src/app/developer/manifest";
import { GET as getManifest } from "../src/app/developer/manifest.webmanifest/route";

const root = process.cwd();

describe("developer PWA", () => {
  it("uses a separate standalone scope and the developer icon set", () => {
    const appManifest = manifest();

    expect(appManifest.scope).toBe("/developer/");
    expect(appManifest.start_url).toBe("/developer/login");
    expect(appManifest.display).toBe("standalone");
    expect(appManifest.background_color).toBe(appManifest.theme_color);
    expect(appManifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: "/developer/icons/icon-192.png", sizes: "192x192" }),
        expect.objectContaining({ src: "/developer/icons/icon-512.png", sizes: "512x512" }),
        expect.objectContaining({ src: "/developer/icons/icon-maskable-512.png", purpose: "maskable" }),
      ]),
    );
    expect(appManifest.shortcuts?.map((shortcut) => shortcut.url)).toContain("/developer/users");
  });

  it("serves the developer manifest from its installed-app URL", async () => {
    const response = getManifest();

    expect(response.headers.get("content-type")).toContain("application/manifest+json");
    expect(await response.json()).toMatchObject({
      id: "/developer/",
      scope: "/developer/",
      start_url: "/developer/login",
    });
  });

  it("generates valid icon sizes from the developer logo", async () => {
    for (const [file, size] of [
      ["icon-192.png", 192],
      ["icon-512.png", 512],
      ["icon-maskable-512.png", 512],
      ["apple-touch-icon.png", 180],
    ] as const) {
      const metadata = await sharp(path.join(root, "public", "developer", "icons", file)).metadata();
      expect(metadata.width, file).toBe(size);
      expect(metadata.height, file).toBe(size);
      expect(metadata.format, file).toBe("png");
    }
  });

  it("uses the developer logo in the morphing launch splash", async () => {
    const runtime = await readFile(
      path.join(root, "src", "components", "developer", "DeveloperPwaRuntime.tsx"),
      "utf8",
    );

    expect(runtime).toContain('src="/logo/developer.jpeg"');
  });

  it("keeps the developer worker network-only", async () => {
    const worker = await readFile(path.join(root, "public", "developer", "sw.js"), "utf8");

    expect(worker).toContain('fetch(request, { cache: "no-store" })');
    expect(worker).not.toContain("caches.open");
    expect(worker).not.toContain("cache.add");
  });
});
