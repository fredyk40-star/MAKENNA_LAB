import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

const projectRoot = process.cwd();
const sourceIcon = path.join(projectRoot, "public", "logo", "developer.jpeg");
const outputDir = path.join(projectRoot, "public", "developer", "icons");

const targets = [
  { size: 192, name: "icon-192.png" },
  { size: 512, name: "icon-512.png" },
  { size: 512, name: "icon-maskable-512.png" },
  { size: 180, name: "apple-touch-icon.png" },
] as const;

async function main(): Promise<void> {
  await mkdir(outputDir, { recursive: true });

  for (const target of targets) {
    const output = await sharp(sourceIcon)
      .resize(target.size, target.size, {
        fit: "contain",
        background: { r: 255, g: 255, b: 255 },
      })
      .flatten({ background: "#ffffff" })
      .png({ compressionLevel: 9, palette: false })
      .toBuffer();
    await writeFile(path.join(outputDir, target.name), output);
  }

  console.log(`Generated ${targets.length} developer PWA icons in public/developer/icons.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
