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
    for (let x = 1; x <= r; x += 1) {
      sum += src[row + Math.min(width - 1, x)];
    }
    for (let x = 0; x < width; x += 1) {
      horiz[row + x] = sum * invW;
      const addIdx = Math.min(width - 1, x + r + 1);
      const subIdx = Math.max(0, x - r);
      sum += src[row + addIdx] - src[row + subIdx];
    }
  }

  for (let x = 0; x < width; x += 1) {
    let sum = horiz[x] * (r + 1);
    for (let y = 1; y <= r; y += 1) {
      sum += horiz[Math.min(height - 1, y) * width + x];
    }
    for (let y = 0; y < height; y += 1) {
      out[y * width + x] = sum * invW;
      const addY = Math.min(height - 1, y + r + 1);
      const subY = Math.max(0, y - r);
      sum += horiz[addY * width + x] - horiz[subY * width + x];
    }
  }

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
    if (fgDensity[i] >= 0.985) {
      trimap[i] = 255;
    } else if (bgDensity[i] >= 0.985) {
      trimap[i] = 0;
    } else {
      trimap[i] = 128;
    }
  }

  return trimap;
}

export function refineAlphaWithGuidedFilter(
  rgbRgba: Uint8ClampedArray,
  rawAlpha: Uint8ClampedArray,
  width: number,
  height: number,
  options?: { radius?: number; eps?: number; tighten?: number }
): Uint8ClampedArray {
  const n = width * height;
  const radius = options?.radius ?? 4;
  const eps = options?.eps ?? 0.002;
  const tighten = options?.tighten ?? 0;

  const bandRadius = Math.max(3, Math.round(Math.min(width, height) * 0.007));
  const trimap = buildAutoTrimap(rawAlpha, width, height, bandRadius);

  const guide = new Float32Array(n);
  const guideSq = new Float32Array(n);
  const p = new Float32Array(n);
  const gp = new Float32Array(n);

  for (let i = 0; i < n; i += 1) {
    const idx = i * 4;
    const lum = (0.2126 * rgbRgba[idx] + 0.7152 * rgbRgba[idx + 1] + 0.0722 * rgbRgba[idx + 2]) / 255;
    const alpha = rawAlpha[i] / 255;
    guide[i] = lum;
    guideSq[i] = lum * lum;
    p[i] = alpha;
    gp[i] = lum * alpha;
  }

  const meanI = fastBoxMean(guide, width, height, radius);
  const meanP = fastBoxMean(p, width, height, radius);
  const meanII = fastBoxMean(guideSq, width, height, radius);
  const meanIP = fastBoxMean(gp, width, height, radius);

  const aArr = new Float32Array(n);
  const bArr = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const varI = Math.max(0, meanII[i] - meanI[i] * meanI[i]);
    const covIP = meanIP[i] - meanI[i] * meanP[i];
    const a = covIP / (varI + eps);
    aArr[i] = a;
    bArr[i] = meanP[i] - a * meanI[i];
  }

  const meanA = fastBoxMean(aArr, width, height, radius);
  const meanB = fastBoxMean(bArr, width, height, radius);

  const refined = new Uint8ClampedArray(n);
  const tightenBias = tighten / 100;
  for (let i = 0; i < n; i += 1) {
    if (trimap[i] === 255) {
      refined[i] = 255;
      continue;
    }
    if (trimap[i] === 0) {
      refined[i] = 0;
      continue;
    }

    let q = Math.max(0, Math.min(1, meanA[i] * guide[i] + meanB[i]));
    if (tightenBias !== 0) {
      q = Math.max(0, Math.min(1, q - tightenBias * 0.45));
      if (tightenBias > 0) {
        q = Math.pow(q, 1 + tightenBias * 1.1);
      }
    }
    const val = Math.round(q * 255);
    refined[i] = val < 10 ? 0 : val > 248 ? 255 : val;
  }

  // Suppress tiny isolated background dust inside transition band.
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      if (refined[i] === 0 || refined[i] > 28) continue;
      const sum =
        refined[i - 1] + refined[i + 1] + refined[i - width] + refined[i + width];
      if (sum < 72) refined[i] = 0;
    }
  }

  return refined;
}
