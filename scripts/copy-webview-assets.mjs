#!/usr/bin/env node
/**
 * Build public/webview-assets/ from locally downloaded, kid-safe web apps.
 *
 * Sources are expected in ./vendor/ (or set the matching env vars):
 *   vendor/blockly-games   -> ZIP from https://github.com/blockly-games/blockly-games
 *                             (deployable files live in appengine/, not repo root)
 *   vendor/phet/<sim>      -> downloaded HTML5 sim folders from https://phet.colorado.edu
 *   vendor/chrome-music-lab/song-maker -> Song Maker client from
 *                             https://musiclab.chromeexperiments.com/Song-Maker/
 *
 * Nothing is downloaded automatically. Missing bundles are skipped with a warning.
 * public/webview-assets/ is generated and is replaced on every run.
 */
import { access, cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const vendorRoot = path.join(root, "vendor");
const destRoot = path.join(root, "public", "webview-assets");

// 'unsafe-inline' and 'unsafe-eval' only apply to script/style directives, so
// they are kept out of default-src (where browsers ignore them).
const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'none'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
].join("; ");

const CSP_META = `<meta name="makenna-webview-csp" http-equiv="Content-Security-Policy" content="${CSP}">`;
const PATCH_CSP = process.env.WEBVIEW_PATCH_CSP !== "0";

// Kid-facing names and one-line descriptions used by the launcher and the
// student portal. Paths stay machine-readable in manifest.json.
const BUNDLE_INFO = {
  "blockly-games": {
    title: "Blockly Games",
    description: "Coding puzzles with blocks",
  },
  "phet/fraction-matcher": {
    title: "Fraction Matcher",
    description: "Match fractions, shapes and numbers",
  },
  "phet/energy-forms-and-changes": {
    title: "Energy Forms & Changes",
    description: "Explore heat, light and energy",
  },
  "phet/wave-interference": {
    title: "Wave Interference",
    description: "Make waves and spot the patterns",
  },
  "chrome-music-lab/song-maker": {
    title: "Song Maker",
    description: "Build a tune with colours",
  },
};

const bundleInfo = (name) =>
  BUNDLE_INFO[name] ?? { title: name, description: name };

const PHET_ATTRIBUTION = [
  "Simulation by PhET Interactive Simulations, University of Colorado Boulder,",
  "licensed under Creative Commons Attribution-NonCommercial 4.0 International",
  "(CC BY-NC 4.0): https://creativecommons.org/licenses/by-nc/4.0/",
  "PhET website: https://phet.colorado.edu/",
  "",
  "CC BY-NC 4.0 permits non-commercial use and redistribution with attribution.",
  "Confirm commercial-use permissions before release in a paid product.",
].join("\n");

// Used when only the official built client (build/Main.js) was downloaded.
const SONG_MAKER_INDEX = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
  <title>Chrome Music Lab - Song Maker</title>
  <style>
    html, body { margin: 0; min-height: 100%; background: #fff; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
    .source-attribution { position: fixed; left: 0; right: 0; bottom: 0; z-index: 2147483647; padding: 4px 10px; background: rgba(255,255,255,.94); border-top: 1px solid #e5e7eb; color: #374151; font-size: 11px; line-height: 1.3; text-align: center; }
    .source-attribution a { color: #1d4ed8; text-decoration: none; }
  </style>
</head>
<body>
  <script src="./build/Main.js"></script>
  <footer class="source-attribution">Song Maker by Google Creative Lab. Apache-2.0. <a href="../../ATTRIBUTION.html">Attribution &amp; licenses</a></footer>
</body>
</html>
`;

const exists = async (target) => {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
};

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);

async function writeUtf8(target, content) {
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content, "utf8");
}

async function copyEntries(source, target, entries) {
  let copied = 0;
  for (const entry of entries) {
    const from = path.join(source, entry);
    if (!(await exists(from))) continue;
    await cp(from, path.join(target, entry), { recursive: true });
    copied += 1;
  }
  return copied;
}

async function patchHtml(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await patchHtml(full);
      continue;
    }
    if (!entry.name.endsWith(".html")) continue;
    const original = await readFile(full, "utf8");
    let html = original.replace(/target-densitydpi\s*=\s*[^,;\s"']+\s*,?\s*/gi, "");
    if (PATCH_CSP && !html.includes("makenna-webview-csp")) {
      html = html.replace(/<head[^>]*>/i, (head) => `${head}\n    ${CSP_META}`);
    }
    if (html !== original) await writeFile(full, html, "utf8");
  }
}

async function writeAttributionPage() {
  await writeUtf8(
    path.join(destRoot, "ATTRIBUTION.html"),
    `<!doctype html>
<html lang="en">
<head>
  ${CSP_META}
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Attribution &amp; licenses</title>
  <style>
    body { font: 16px/1.5 system-ui, sans-serif; max-width: 760px; margin: 2rem auto; padding: 0 1rem; color: #111827; }
    h1 { font-size: 1.5rem; }
    section { border-top: 1px solid #e5e7eb; padding-top: 1rem; margin-top: 1.5rem; }
    code { background: #f3f4f6; padding: 0.1rem 0.3rem; border-radius: 3px; }
    a { color: #1d4ed8; }
  </style>
</head>
<body>
  <p><a href="./index.html">&larr; Back to apps</a></p>
  <h1>Attribution &amp; licenses</h1>
  <p>These apps are bundled for offline, ad-free use in MAKENNA LAB's kid-safe WebView.</p>

  <section>
    <h2>Blockly Games</h2>
    <p>Copyright 2016 Google Inc. Licensed under the Apache License, Version 2.0.</p>
    <p>Full license: <a href="./licenses/blockly-games-LICENSE.txt">blockly-games-LICENSE.txt</a></p>
    <p>Source: <code>https://github.com/blockly-games/blockly-games</code></p>
  </section>

  <section>
    <h2>PhET Interactive Simulations</h2>
    <p>${escapeHtml(PHET_ATTRIBUTION).replace(/\n/g, "<br>")}</p>
    <p>Local notice: <a href="./phet/ATTRIBUTION.txt">phet/ATTRIBUTION.txt</a></p>
  </section>

  <section>
    <h2>Chrome Music Lab</h2>
    <p>Song Maker by Google Creative Lab. Licensed under the Apache License, Version 2.0.</p>
    <p>Full license: <a href="./licenses/chrome-music-lab-LICENSE.txt">chrome-music-lab-LICENSE.txt</a></p>
    <p>Source: <code>https://github.com/googlecreativelab/chrome-music-lab</code></p>
  </section>
</body>
</html>
`,
  );
}

async function writeLauncher(manifest) {
  const cards = manifest.bundles
    .map((bundle) => {
      const href = bundle.name === "blockly-games" ? `./${bundle.path}?lang=en` : `./${bundle.path}`;
      return `
      <a class="card" href="${escapeHtml(href)}">
        <span class="card-title">${escapeHtml(bundle.title)}</span>
        <span class="card-desc">${escapeHtml(bundle.description)}</span>
      </a>`;
    })
    .join("");

  await writeUtf8(
    path.join(destRoot, "index.html"),
    `<!doctype html>
<html lang="en">
<head>
  ${CSP_META}
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>MAKENNA LAB - Kid-safe apps</title>
  <style>
    body { font: 16px/1.5 system-ui, sans-serif; margin: 0; padding: 2rem 1rem; background: #f8fafc; color: #0f172a; }
    main { max-width: 760px; margin: 0 auto; }
    h1 { font-size: 1.75rem; margin-bottom: 0.25rem; }
    p { color: #475569; }
    .grid { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); margin-top: 1.5rem; }
    .card { display: block; padding: 1.25rem; min-height: 96px; background: #fff; border: 2px solid #cbd5e1; border-radius: 14px; color: #0f172a; text-decoration: none; }
    .card:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }
    .card-title { display: block; font-weight: 700; font-size: 1.1rem; }
    .card-desc { display: block; margin-top: 0.35rem; color: #64748b; font-size: 0.9rem; }
    footer { margin-top: 2rem; font-size: 0.9rem; }
  </style>
</head>
<body>
  <main>
    <h1>Kid-safe apps</h1>
    <p>Ages 6-8. Ad-free, no login, and self-hosted inside MAKENNA LAB.</p>
    <div class="grid">${
      cards
        ? `\n${cards}\n    `
        : '\n      <p>No bundles were copied. See docs/WEBVIEW_KIDS_APPS.md.</p>\n    '
    }</div>
    <footer><a href="./ATTRIBUTION.html">Attribution &amp; licenses</a></footer>
  </main>
</body>
</html>
`,
  );
}

async function writeLicenseFiles(manifest, blocklySource, musicSource) {
  await mkdir(path.join(destRoot, "licenses"), { recursive: true });
  const blocklyLicense = path.join(blocklySource, "LICENSE");
  if (await exists(blocklyLicense)) {
    await cp(blocklyLicense, path.join(destRoot, "licenses", "blockly-games-LICENSE.txt"));
    const bundle = manifest.bundles.find((item) => item.name === "blockly-games");
    if (bundle) bundle.license = "licenses/blockly-games-LICENSE.txt";
  }

  const musicLicense = path.join(musicSource, "LICENSE");
  if (await exists(musicLicense)) {
    await cp(musicLicense, path.join(destRoot, "licenses", "chrome-music-lab-LICENSE.txt"));
    const bundle = manifest.bundles.find((item) => item.name === "chrome-music-lab/song-maker");
    if (bundle) bundle.license = "licenses/chrome-music-lab-LICENSE.txt";
  }

  if (manifest.bundles.some((item) => item.name.startsWith("phet/"))) {
    await writeUtf8(path.join(destRoot, "phet", "ATTRIBUTION.txt"), `${PHET_ATTRIBUTION}\n`);
  }
}

async function main() {
  await rm(destRoot, { recursive: true, force: true });
  await mkdir(destRoot, { recursive: true });

  const manifest = {
    generatedAt: new Date().toISOString(),
    source: "local vendor folders",
    cspPatched: PATCH_CSP,
    bundles: [],
  };

  // Blockly Games ----------------------------------------------------------
  const blocklySource = process.env.BLOCKLY_GAMES_DIR ?? path.join(vendorRoot, "blockly-games");
  const blocklyApp = (await exists(path.join(blocklySource, "appengine")))
    ? path.join(blocklySource, "appengine")
    : blocklySource;
  const blocklyTarget = path.join(destRoot, "blockly-games");
  if (await exists(path.join(blocklyApp, "index.html"))) {
    await mkdir(blocklyTarget, { recursive: true });
    const copied = await copyEntries(blocklyApp, blocklyTarget, [
      "index.html",
      "index",
      "common",
      "third-party",
      "src",
      "maze.html",
      "maze",
      "puzzle.html",
      "puzzle",
      "bird.html",
      "bird",
      "movie.html",
      "movie",
      "music.html",
      "music",
      "pond-duck.html",
      "pond-tutor.html",
      "pond",
      "turtle.html",
      "turtle",
      "gallery.html",
      "gallery",
      "favicon.ico",
      "apple-touch-icon.png",
    ]);
    await patchHtml(blocklyTarget);
    manifest.bundles.push({
      name: "blockly-games",
      path: "blockly-games/index.html",
      ...bundleInfo("blockly-games"),
      copiedEntries: copied,
      source: "https://github.com/blockly-games/blockly-games",
      license: "Apache-2.0",
      attribution: "ATTRIBUTION.html",
    });
  } else {
    console.warn(`[skip] Blockly Games app not found at ${blocklyApp}`);
  }

  // PhET -------------------------------------------------------------------
  const phetSource = process.env.PHET_DIR ?? path.join(vendorRoot, "phet");
  const sims = (process.env.PHET_SIMS ?? "fraction-matcher,energy-forms-and-changes,wave-interference")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  for (const sim of sims) {
    const from = path.join(phetSource, sim);
    if (!(await exists(path.join(from, "index.html")))) {
      console.warn(`[skip] PhET sim '${sim}' not found at ${from}`);
      continue;
    }
    const to = path.join(destRoot, "phet", sim);
    await mkdir(to, { recursive: true });
    const copied = await copyEntries(from, to, ["index.html", "assets", "images", "js", "css", "sounds"]);
    await patchHtml(to);
    manifest.bundles.push({
      name: `phet/${sim}`,
      path: `phet/${sim}/index.html`,
      ...bundleInfo(`phet/${sim}`),
      copiedEntries: copied,
      source: `https://phet.colorado.edu/en/simulation/${sim}`,
      license: "CC BY-NC 4.0",
      attribution: "phet/ATTRIBUTION.txt",
    });
  }

  // Chrome Music Lab -------------------------------------------------------
  const musicSource = process.env.MUSIC_LAB_DIR ?? path.join(vendorRoot, "chrome-music-lab");
  const musicTarget = path.join(destRoot, "chrome-music-lab", "song-maker");
  const songMakerSource = path.join(musicSource, "song-maker");
  const songMakerIndex = await exists(path.join(songMakerSource, "index.html"));
  const songMakerJs = await exists(path.join(songMakerSource, "build", "Main.js"));
  if (songMakerIndex || songMakerJs) {
    await mkdir(musicTarget, { recursive: true });
    if (!songMakerIndex) {
      await writeUtf8(path.join(musicTarget, "index.html"), SONG_MAKER_INDEX);
    }
    const copied =
      (await copyEntries(songMakerSource, musicTarget, ["index.html", "build", "images"])) +
      (songMakerIndex ? 0 : 1);
    await patchHtml(musicTarget);
    manifest.bundles.push({
      name: "chrome-music-lab/song-maker",
      path: "chrome-music-lab/song-maker/index.html",
      ...bundleInfo("chrome-music-lab/song-maker"),
      copiedEntries: copied,
      source: "https://github.com/googlecreativelab/chrome-music-lab",
      license: "Apache-2.0",
      attribution: "ATTRIBUTION.html",
    });
  } else {
    console.warn(`[skip] Chrome Music Lab Song Maker not found at ${songMakerSource}`);
  }

  await writeLicenseFiles(manifest, blocklySource, musicSource);
  await writeAttributionPage();
  await writeLauncher(manifest);
  await writeFile(path.join(destRoot, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  if (manifest.bundles.length === 0) {
    console.error(
      "No bundles copied. Download the apps into ./vendor/ (see docs/WEBVIEW_KIDS_APPS.md) and re-run.",
    );
    process.exitCode = 1;
    return;
  }

  console.log(`Copied ${manifest.bundles.length} bundle(s) into public/webview-assets/:`);
  for (const bundle of manifest.bundles) console.log(`  - ${bundle.path}`);
  console.log(
    PATCH_CSP
      ? "CSP meta tags applied. Set WEBVIEW_PATCH_CSP=0 to disable."
      : "CSP patching disabled with WEBVIEW_PATCH_CSP=0.",
  );
}

main().catch((error) => {
  console.error("copy-webview-assets failed:", error);
  process.exitCode = 1;
});
