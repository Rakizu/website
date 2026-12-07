import {
  computePerceptualColorDist,
  estimateBorderBackgroundPalette,
  sampleSeedPalette,
} from './color-palette-sampling';

export { computePerceptualColorDist, estimateBorderBackgroundPalette };

export interface ClassicalWandOptions {
  /** Perceptual color distance tolerance 5..65 (default 24). */
  tolerance?: number;
  /** Contiguous edge flood-fill (protects inner white clothes/logos). Default true. */
  contiguous?: boolean;
  /** Optional click seed coordinates in pixel space. */
  seedPoint?: { x: number; y: number } | null;
  /** Anti-alias feather ramp width in perceptual color units (default 12). */
  feather?: number;
}

function rampAlpha(dist: number, tol: number, feather: number, origAlpha: number): number {
  if (origAlpha === 0 || dist <= tol) return 0;
  if (dist >= tol + feather) return origAlpha;
  const t = (dist - tol) / Math.max(1, feather);
  return Math.round(t * t * (3 - 2 * t) * origAlpha);
}

/**
 * Pure Pre-AI Classical Magic Wand (8-neighbor BFS Flood-Fill + Perceptual Color Ramp).
 * Executes deterministically in milliseconds with zero model downloads.
 */
export function runClassicalMagicWand(
  srcRgba: Uint8ClampedArray,
  width: number,
  height: number,
  options?: ClassicalWandOptions
): Uint8ClampedArray {
  const n = width * height;
  const tol = Math.max(4, Math.min(75, options?.tolerance ?? 24));
  const feather = Math.max(4, Math.min(28, options?.feather ?? 12));
  const contiguous = options?.contiguous ?? true;
  const palette = options?.seedPoint
    ? sampleSeedPalette(srcRgba, width, height, options.seedPoint)
    : estimateBorderBackgroundPalette(srcRgba, width, height);

  const minDist = new Float32Array(n);
  const out = new Uint8ClampedArray(n);

  for (let i = 0; i < n; i += 1) {
    const idx = i * 4;
    const origA = srcRgba[idx + 3];
    out[i] = origA;
    if (origA < 20) continue;
    let best = 255;
    for (let k = 0; k < palette.length; k += 1) {
      const d = computePerceptualColorDist(
        srcRgba[idx], srcRgba[idx + 1], srcRgba[idx + 2],
        palette[k][0], palette[k][1], palette[k][2]
      );
      if (d < best) best = d;
    }
    minDist[i] = best;
  }

  if (!contiguous) {
    for (let i = 0; i < n; i += 1) {
      out[i] = rampAlpha(minDist[i], tol, feather, srcRgba[i * 4 + 3]);
    }
    return out;
  }

  const visited = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;

  const trySeed = (idx: number) => {
    if (visited[idx]) return;
    if (srcRgba[idx * 4 + 3] < 20 || minDist[idx] <= tol + feather) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  if (options?.seedPoint) {
    const sx = Math.max(0, Math.min(width - 1, Math.round(options.seedPoint.x)));
    const sy = Math.max(0, Math.min(height - 1, Math.round(options.seedPoint.y)));
    trySeed(sy * width + sx);
  } else {
    for (let x = 0; x < width; x += 1) {
      trySeed(x);
      trySeed((height - 1) * width + x);
    }
    for (let y = 1; y < height - 1; y += 1) {
      trySeed(y * width);
      trySeed(y * width + (width - 1));
    }
  }

  const maxStep = Math.max(12, tol * 0.72);
  const maxGradDist = tol * 2.1 + feather;
  const dx8 = [-1, 0, 1, -1, 1, -1, 0, 1];
  const dy8 = [-1, -1, -1, 0, 0, 1, 1, 1];

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % width;
    const cy = (cur - cx) / width;
    const cIdx = cur * 4;

    for (let d = 0; d < 8; d += 1) {
      const nx = cx + dx8[d];
      const ny = cy + dy8[d];
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      const ni = ny * width + nx;
      if (visited[ni]) continue;

      const nIdx = ni * 4;
      if (srcRgba[nIdx + 3] < 20) {
        visited[ni] = 1;
        queue[tail++] = ni;
        continue;
      }

      const step = computePerceptualColorDist(
        srcRgba[cIdx], srcRgba[cIdx + 1], srcRgba[cIdx + 2],
        srcRgba[nIdx], srcRgba[nIdx + 1], srcRgba[nIdx + 2]
      );
      const matchesBase = minDist[ni] <= tol + feather && step <= Math.max(18, tol);
      const matchesGradient = minDist[ni] <= maxGradDist && step <= maxStep;
      if (matchesBase || matchesGradient) {
        visited[ni] = 1;
        queue[tail++] = ni;
      }
    }
  }

  for (let k = 0; k < tail; k += 1) {
    const i = queue[k];
    const origA = srcRgba[i * 4 + 3];
    out[i] = origA < 20 || minDist[i] <= tol * 1.45
      ? 0
      : rampAlpha(minDist[i], tol * 1.45, feather, origA);
  }

  const aaMax = tol + feather * 1.75;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      if (visited[i] || out[i] === 0) continue;
      const touchesBg =
        (x > 0 && out[i - 1] === 0) || (x + 1 < width && out[i + 1] === 0) ||
        (y > 0 && out[i - width] === 0) || (y + 1 < height && out[i + width] === 0);
      if (touchesBg && minDist[i] < aaMax) {
        out[i] = Math.min(out[i], rampAlpha(minDist[i], tol, feather * 1.75, out[i]));
      }
    }
  }

  return out;
}
