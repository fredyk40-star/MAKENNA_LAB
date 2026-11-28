import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

const projectRoot = process.cwd();
const sourceLogo = path.join(projectRoot, "public", "logo", "Makenna Lab Learning Emblem-1.png");
const outputDir = path.join(projectRoot, "public", "icons");

const targets = [
  { size: 192, name: "icon-192.png" },
  { size: 512, name: "icon-512.png" },
  { size: 180, name: "apple-touch-icon.png" },
  { size: 32, name: "favicon-32.png" },
] as const;

function backgroundSvg(size: number): string {
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="ink" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0A0618"/>
      <stop offset="0.55" stop-color="#0B1028"/>
      <stop offset="1" stop-color="#050816"/>
    </linearGradient>
    <radialGradient id="pearl" cx="22%" cy="18%" r="58%">
      <stop offset="0" stop-color="#F5F2FF" stop-opacity="0.60"/>
      <stop offset="1" stop-color="#F5F2FF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="ice" cx="82%" cy="24%" r="52%">
      <stop offset="0" stop-color="#D8F3FF" stop-opacity="0.30"/>
      <stop offset="1" stop-color="#D8F3FF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="olive" cx="58%" cy="92%" r="58%">
      <stop offset="0" stop-color="#6E7A3B" stop-opacity="0.30"/>
      <stop offset="1" stop-color="#6E7A3B" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${size}" height="${size}" fill="url(#ink)"/>
  <rect width="${size}" height="${size}" fill="url(#pearl)"/>
  <rect width="${size}" height="${size}" fill="url(#ice)"/>
  <rect width="${size}" height="${size}" fill="url(#olive)"/>
</svg>`.trim();
}

async function main(): Promise<void> {
  await mkdir(outputDir, { recursive: true });

  const trimmedLogo = await sharp(sourceLogo).trim().png().toBuffer();
  const trimmed = await sharp(trimmedLogo).metadata();
  if (!trimmed.width || !trimmed.height) {
    throw new Error("Unable to read the source logo dimensions.");
  }

  for (const target of targets) {
    const box = Math.round(target.size * 0.78);
    const logo = await sharp(trimmedLogo)
      .resize(box, box, { fit: "inside", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();

    const output = await sharp(Buffer.from(backgroundSvg(target.size)))
      .composite([{ input: logo, gravity: "centre" }])
      .png({ compressionLevel: 9, palette: false })
      .toBuffer();

    await writeFile(path.join(outputDir, target.name), output);
  }

  console.log(`Generated ${targets.length} PWA icons in public/icons.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
