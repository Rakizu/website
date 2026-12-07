export interface AutoEnhanceParams {
  exposure: number;
  shadows: number;
  highlights: number;
  contrast: number;
  vibrance: number;
  gainR: number;
  gainG: number;
  gainB: number;
}

/**
 * Computes soft Lightroom-style midtone exposure, shadow/highlight recovery, and neutral-highlight WB.
 */
export function analyzeAutoEnhance(imageData: {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}): AutoEnhanceParams {
  const { data } = imageData;
  let totalOpaque = 0;
  let sumLum = 0;
  let darkCount = 0;
  let brightCount = 0;
  let neutralCount = 0;
  let neuR = 0;
  let neuG = 0;
  let neuB = 0;

  const stride = data.length > 400000 ? 16 : 4;
  for (let i = 0; i < data.length; i += stride) {
    if (data[i + 3] < 32) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sumLum += lum;
    if (lum < 55) darkCount += 1;
    if (lum > 215) brightCount += 1;
    totalOpaque += 1;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
    if (lum > 85 && lum < 245 && sat < 0.24) {
      neuR += r;
      neuG += g;
      neuB += b;
      neutralCount += 1;
    }
  }

  if (totalOpaque < 16) {
    return { exposure: 0, shadows: 0, highlights: 0, contrast: 0, vibrance: 0, gainR: 1, gainG: 1, gainB: 1 };
  }

  const avgLum = sumLum / totalOpaque;
  const darkRatio = darkCount / totalOpaque;
  const brightRatio = brightCount / totalOpaque;
  const exposure = Math.max(-18, Math.min(24, (124 - avgLum) * 0.28));
  const shadows = darkRatio > 0.25 ? Math.min(26, Math.round(darkRatio * 52)) : 6;
  const highlights = brightRatio > 0.14 ? -Math.min(28, Math.round(brightRatio * 68)) : -8;

  let gainR = 1;
  let gainG = 1;
  let gainB = 1;
  if (neutralCount >= 8) {
    const ar = neuR / neutralCount;
    const ag = neuG / neutralCount;
    const ab = neuB / neutralCount;
    const gray = (ar + ag + ab) / 3;
    const bound = (v: number) => Math.max(0.92, Math.min(1.08, v));
    gainR = bound(gray / Math.max(1, ar));
    gainG = bound(gray / Math.max(1, ag));
    gainB = bound(gray / Math.max(1, ab));
  }

  return { exposure, shadows, highlights, contrast: 10, vibrance: 12, gainR, gainG, gainB };
}
