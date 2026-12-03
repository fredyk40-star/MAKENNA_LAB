const SAMPLE_STEP = 4;
const SEARCH_RADIUS = 20;

function hasInkNearSample(
  mask: Uint8Array,
  x: number,
  y: number,
  width: number,
  height: number,
): boolean {
  const radius = Math.floor(SAMPLE_STEP / 2);
  for (let dy = -radius; dy <= radius; dy += 1) {
    const sampleY = y + dy;
    if (sampleY < 0 || sampleY >= height) continue;
    for (let dx = -radius; dx <= radius; dx += 1) {
      const sampleX = x + dx;
      if (sampleX < 0 || sampleX >= width) continue;
      if (mask[sampleY * width + sampleX]) return true;
    }
  }
  return false;
}

function isNear(
  mask: Uint8Array,
  x: number,
  y: number,
  width: number,
  height: number,
): boolean {
  for (let dy = -SEARCH_RADIUS; dy <= SEARCH_RADIUS; dy += 1) {
    const sampleY = y + dy;
    if (sampleY < 0 || sampleY >= height) continue;
    for (let dx = -SEARCH_RADIUS; dx <= SEARCH_RADIUS; dx += 1) {
      const sampleX = x + dx;
      if (sampleX < 0 || sampleX >= width) continue;
      if (mask[sampleY * width + sampleX]) return true;
    }
  }
  return false;
}

export function scoreTraceMasks(
  guideMask: Uint8Array,
  drawingMask: Uint8Array,
  width: number,
  height: number,
): number {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new RangeError("Tracing mask dimensions must be positive integers.");
  }
  if (guideMask.length !== width * height || drawingMask.length !== width * height) {
    throw new RangeError("Tracing masks must match their dimensions.");
  }

  let guideSamples = 0;
  let coveredGuideSamples = 0;
  let inkSamples = 0;
  let alignedInkSamples = 0;

  for (let y = 0; y < height; y += SAMPLE_STEP) {
    for (let x = 0; x < width; x += SAMPLE_STEP) {
      if (hasInkNearSample(guideMask, x, y, width, height)) {
        guideSamples += 1;
        if (isNear(drawingMask, x, y, width, height)) coveredGuideSamples += 1;
      }
      if (hasInkNearSample(drawingMask, x, y, width, height)) {
        inkSamples += 1;
        if (isNear(guideMask, x, y, width, height)) alignedInkSamples += 1;
      }
    }
  }

  if (!guideSamples || !inkSamples) return 0;
  const guideCoverage = coveredGuideSamples / guideSamples;
  const strokeAlignment = alignedInkSamples / inkSamples;
  return Math.round(Math.min(guideCoverage, strokeAlignment) * 100);
}
