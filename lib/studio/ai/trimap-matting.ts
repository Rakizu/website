import { refineCrispCutoutMask } from './crisp-edge-matting';

export function fastBoxMean(
  src: Float32Array,
  width: number,
  height: number,
  radius: number
): Float32Array {
  const n = width * height;
  const horiz = new Float32Array(n);
  const out = new Float32Array(n);
  const r = Math.max(1, Math.min(radius, 24));
  const invW = 1 / (2 * r + 1);

  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    let sum = src[row] * (r + 1);
    for (let x = 1; x <= r; x += 1) sum += src[row + Math.min(width - 1, x)];
    for (let x = 0; x < width; x += 1) {
      horiz[row + x] = sum * invW;
      sum += src[row + Math.min(width - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }

  for (let x = 0; x < width; x += 1) {
    let sum = horiz[x] * (r + 1);
    for (let y = 1; y <= r; y += 1) sum += horiz[Math.min(height - 1, y) * width + x];
    for (let y = 0; y < height; y += 1) {
      out[y * width + x] = sum * invW;
      sum += horiz[Math.min(height - 1, y + r + 1) * width + x] - horiz[Math.max(0, y - r) * width + x];
    }
  }

  return out;
}

export function detectBoundarySeeds(
  rawAlpha: Uint8ClampedArray,
  width: number,
  height: number
): Float32Array {
  const n = width * height;
  const seeds = new Float32Array(n);
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      const i = row + x;
      const a = rawAlpha[i];
      if (a > 10 && a < 245) {
        seeds[i] = 1;
      } else if (
        (x > 0 && Math.abs(a - rawAlpha[i - 1]) >= 60) ||
        (x + 1 < width && Math.abs(a - rawAlpha[i + 1]) >= 60) ||
        (y > 0 && Math.abs(a - rawAlpha[i - width]) >= 60) ||
        (y + 1 < height && Math.abs(a - rawAlpha[i + width]) >= 60)
      ) {
        seeds[i] = 1;
      }
    }
  }
  return seeds;
}

/**
 * 3x3 separable cross smoothing inside edgeBand removes 1px color-snap spikes while protecting thin strands.
 */
export function smoothEdgeBand(
  buf: Float32Array,
  bandMask: Float32Array,
  rawAlpha: Uint8ClampedArray,
  width: number,
  height: number
): Float32Array {
  const n = width * height;
  const tmp = new Float32Array(buf);
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    for (let x = 1; x < width - 1; x += 1) {
      const i = row + x;
      if (bandMask[i] <= 0.0005 || (rawAlpha[i] >= 180 && rawAlpha[i - 1] === 0 && rawAlpha[i + 1] === 0)) continue;
      tmp[i] = buf[i - 1] * 0.2 + buf[i] * 0.6 + buf[i + 1] * 0.2;
    }
  }
  const out = new Float32Array(tmp);
  for (let y = 1; y < height - 1; y += 1) {
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      const i = row + x;
      if (bandMask[i] <= 0.0005 || (rawAlpha[i] >= 180 && rawAlpha[i - width] === 0 && rawAlpha[i + width] === 0)) continue;
      out[i] = tmp[i - width] * 0.2 + tmp[i] * 0.6 + tmp[i + width] * 0.2;
    }
  }
  for (let i = 0; i < n; i += 1) if (bandMask[i] <= 0.0005) out[i] = buf[i];
  return out;
}

/**
 * Generates an Adobe/Canva-style 3-region trimap (0 = BG, 128 = unknown edge band, 255 = FG).
 */
export function buildAutoTrimap(
  rawAlpha: Uint8ClampedArray,
  width: number,
  height: number,
  bandRadius = 5
): Uint8Array {
  const n = width * height;
  const trimap = new Uint8Array(n);
  const fgBin = new Float32Array(n);
  const bgBin = new Float32Array(n);

  for (let i = 0; i < n; i += 1) {
    fgBin[i] = rawAlpha[i] >= 240 ? 1 : 0;
    bgBin[i] = rawAlpha[i] <= 15 ? 1 : 0;
  }

  const r = Math.max(2, Math.min(bandRadius, 14));
  const fgDensity = fastBoxMean(fgBin, width, height, r);
  const bgDensity = fastBoxMean(bgBin, width, height, r);

  for (let i = 0; i < n; i += 1) {
    trimap[i] = fgDensity[i] >= 0.985 ? 255 : bgDensity[i] >= 0.985 ? 0 : 128;
  }
  return trimap;
}

export function refineAlphaWithGuidedFilter(
  rgbRgba: Uint8ClampedArray,
  rawAlpha: Uint8ClampedArray,
  width: number,
  height: number,
  options?: { radius?: number; eps?: number; tighten?: number; crispness?: number }
): Uint8ClampedArray {
  return refineCrispCutoutMask(rgbRgba, rawAlpha, width, height, {
    tighten: options?.tighten,
    crispness: options?.crispness ?? 75,
  });
}
