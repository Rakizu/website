/**
 * CompuPhase Redmean perceptual RGB distance scaled to [0..255].
 */
export function computePerceptualColorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  const weightR = 2 + rMean / 256;
  const weightB = 2 + (255 - rMean) / 256;
  return Math.sqrt(weightR * dr * dr + 4 * dg * dg + weightB * db * db) / 3;
}

export function estimateBorderBackgroundPalette(
  srcRgba: Uint8ClampedArray,
  width: number,
  height: number
): Array<[number, number, number]> {
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  let total = 0;

  const sample = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    if (srcRgba[idx + 3] < 20) return;
    const r = srcRgba[idx];
    const g = srcRgba[idx + 1];
    const b = srcRgba[idx + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const entry = buckets.get(key) || { count: 0, r: 0, g: 0, b: 0 };
    entry.count += 1;
    entry.r += r;
    entry.g += g;
    entry.b += b;
    buckets.set(key, entry);
    total += 1;
  };

  for (let x = 0; x < width; x += 1) {
    sample(x, 0);
    if (height > 1) sample(x, height - 1);
  }
  for (let y = 1; y < height - 1; y += 1) {
    sample(0, y);
    if (width > 1) sample(width - 1, y);
  }
  if (total === 0) return [[255, 255, 255]];

  const sorted = [...buckets.values()].sort((a, b) => b.count - a.count);
  const minCount = Math.max(1, total * 0.06);
  const palette: Array<[number, number, number]> = [];
  for (const item of sorted) {
    if (palette.length >= 3) break;
    if (palette.length === 0 || item.count >= minCount) {
      palette.push([item.r / item.count, item.g / item.count, item.b / item.count]);
    }
  }
  return palette;
}

export function sampleSeedPalette(
  srcRgba: Uint8ClampedArray,
  width: number,
  height: number,
  seed: { x: number; y: number }
): Array<[number, number, number]> {
  const sx = Math.max(0, Math.min(width - 1, Math.round(seed.x)));
  const sy = Math.max(0, Math.min(height - 1, Math.round(seed.y)));
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;

  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = Math.max(0, Math.min(width - 1, sx + dx));
      const ny = Math.max(0, Math.min(height - 1, sy + dy));
      const idx = (ny * width + nx) * 4;
      if (srcRgba[idx + 3] < 20) continue;
      rSum += srcRgba[idx];
      gSum += srcRgba[idx + 1];
      bSum += srcRgba[idx + 2];
      count += 1;
    }
  }
  if (count === 0) return estimateBorderBackgroundPalette(srcRgba, width, height);
  return [[rSum / count, gSum / count, bSum / count]];
}
