import { fastBoxMean } from './trimap-matting';

/**
 * Multi-scale Foreground Color Decontamination (Photoshop Select & Mask principle).
 * Extrapolates pure foreground colors outward into semi-transparent edge pixels to remove halo bleed.
 */
export function decontaminateForegroundHalo(
  srcRgba: Uint8ClampedArray,
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  strength = 0.9
): Uint8ClampedArray {
  const n = width * height;
  const out = new Uint8ClampedArray(n * 4);
  const clampedStrength = Math.max(0, Math.min(1, strength));

  if (clampedStrength <= 0.01) {
    out.set(srcRgba);
    for (let i = 0; i < n; i += 1) out[i * 4 + 3] = alpha[i];
    return out;
  }

  const fgR = new Float32Array(n);
  const fgG = new Float32Array(n);
  const fgB = new Float32Array(n);
  const weight = new Float32Array(n);

  for (let i = 0; i < n; i += 1) {
    const a = alpha[i];
    const idx = i * 4;
    if (a >= 244) {
      const w = a / 255;
      fgR[i] = srcRgba[idx] * w;
      fgG[i] = srcRgba[idx + 1] * w;
      fgB[i] = srcRgba[idx + 2] * w;
      weight[i] = w;
    }
  }

  // Diffuse pure foreground colors across 2 radii so tight and wide halos both resolve cleanly.
  let estR = fgR;
  let estG = fgG;
  let estB = fgB;
  let estW = weight;

  for (const r of [4, 2]) {
    const sumR = fastBoxMean(estR, width, height, r);
    const sumG = fastBoxMean(estG, width, height, r);
    const sumB = fastBoxMean(estB, width, height, r);
    const sumW = fastBoxMean(estW, width, height, r);

    const nextR = new Float32Array(n);
    const nextG = new Float32Array(n);
    const nextB = new Float32Array(n);
    const nextW = new Float32Array(n);

    for (let i = 0; i < n; i += 1) {
      if (estW[i] > 0.8) {
        nextR[i] = estR[i];
        nextG[i] = estG[i];
        nextB[i] = estB[i];
        nextW[i] = estW[i];
      } else if (sumW[i] > 0.002) {
        const w = Math.min(1, sumW[i] * 2);
        nextR[i] = (sumR[i] / sumW[i]) * w;
        nextG[i] = (sumG[i] / sumW[i]) * w;
        nextB[i] = (sumB[i] / sumW[i]) * w;
        nextW[i] = w;
      }
    }

    estR = nextR;
    estG = nextG;
    estB = nextB;
    estW = nextW;
  }

  for (let i = 0; i < n; i += 1) {
    const idx = i * 4;
    const a = alpha[i];
    out[idx + 3] = a;

    if (a === 0 || a >= 250 || estW[i] <= 0.01) {
      out[idx] = srcRgba[idx];
      out[idx + 1] = srcRgba[idx + 1];
      out[idx + 2] = srcRgba[idx + 2];
      continue;
    }

    const pureR = estR[i] / estW[i];
    const pureG = estG[i] / estW[i];
    const pureB = estB[i] / estW[i];
    const alpha01 = a / 255;
    const replaceFactor = (1 - alpha01 * 0.72) * clampedStrength;

    out[idx] = Math.round(srcRgba[idx] * (1 - replaceFactor) + pureR * replaceFactor);
    out[idx + 1] = Math.round(srcRgba[idx + 1] * (1 - replaceFactor) + pureG * replaceFactor);
    out[idx + 2] = Math.round(srcRgba[idx + 2] * (1 - replaceFactor) + pureB * replaceFactor);
  }

  return out;
}
