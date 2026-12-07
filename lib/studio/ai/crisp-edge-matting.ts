import { detectBoundarySeeds, fastBoxMean, smoothEdgeBand } from './trimap-matting';

export interface CrispEdgeOptions {
  /** Alpha slope crispness 0..100 (default 75: collapses mushy ramps into 1-2px crisp AA edge). */
  crispness?: number;
  /** Morphological edge shift -30..30 (+ shrinks/chokes inward, - expands outward). */
  tighten?: number;
  /** Boundary search radius in pixels around raw mask edges. */
  bandRadius?: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Hybrid Classical Pre-AI 3D Color-Vector Edge Snap + Select & Mask Contrast/Shift.
 * Collapses blurry neural masks into crisp 1-2px anti-aliased edges without smearing equal-luminance borders.
 */
export function refineCrispCutoutMask(
  srcRgba: Uint8ClampedArray,
  rawAlpha: Uint8ClampedArray,
  width: number,
  height: number,
  options?: CrispEdgeOptions
): Uint8ClampedArray {
  const n = width * height;
  const crispness = Math.max(0, Math.min(100, options?.crispness ?? 75));
  const tighten = Math.max(-30, Math.min(30, options?.tighten ?? 0));
  const bandRadius =
    options?.bandRadius ?? Math.max(2, Math.min(4, Math.round(Math.min(width, height) * 0.004)));

  const bandMask = fastBoxMean(detectBoundarySeeds(rawAlpha, width, height), width, height, bandRadius);
  const fgR = new Float32Array(n);
  const fgG = new Float32Array(n);
  const fgB = new Float32Array(n);
  const fgW = new Float32Array(n);
  const bgR = new Float32Array(n);
  const bgG = new Float32Array(n);
  const bgB = new Float32Array(n);
  const bgW = new Float32Array(n);

  for (let i = 0; i < n; i += 1) {
    const a = rawAlpha[i];
    const idx = i * 4;
    if (a >= 240) {
      const w = a / 255;
      fgR[i] = srcRgba[idx] * w;
      fgG[i] = srcRgba[idx + 1] * w;
      fgB[i] = srcRgba[idx + 2] * w;
      fgW[i] = w;
    } else if (a <= 15) {
      const w = (255 - a) / 255;
      bgR[i] = srcRgba[idx] * w;
      bgG[i] = srcRgba[idx + 1] * w;
      bgB[i] = srcRgba[idx + 2] * w;
      bgW[i] = w;
    }
  }

  const rColor = Math.max(7, Math.min(14, bandRadius + 6));
  const meanFgR = fastBoxMean(fgR, width, height, rColor);
  const meanFgG = fastBoxMean(fgG, width, height, rColor);
  const meanFgB = fastBoxMean(fgB, width, height, rColor);
  const meanFgW = fastBoxMean(fgW, width, height, rColor);
  const meanBgR = fastBoxMean(bgR, width, height, rColor);
  const meanBgG = fastBoxMean(bgG, width, height, rColor);
  const meanBgB = fastBoxMean(bgB, width, height, rColor);
  const meanBgW = fastBoxMean(bgW, width, height, rColor);

  const blended = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const p01 = rawAlpha[i] / 255;
    if (bandMask[i] <= 0.0005) {
      blended[i] = rawAlpha[i] >= 128 ? 1 : 0;
      continue;
    }

    let alpha01 = p01;
    const edgeUncert =
      rawAlpha[i] > 14 && rawAlpha[i] < 241 ? Math.pow(4 * p01 * (1 - p01), 0.75) : 0;

    if (edgeUncert > 0 && meanFgW[i] > 0.015 && meanBgW[i] > 0.015) {
      const fR = meanFgR[i] / meanFgW[i];
      const fG = meanFgG[i] / meanFgW[i];
      const fB = meanFgB[i] / meanFgW[i];
      const bR = meanBgR[i] / meanBgW[i];
      const bG = meanBgG[i] / meanBgW[i];
      const bB = meanBgB[i] / meanBgW[i];
      const dr = fR - bR;
      const dg = fG - bG;
      const db = fB - bB;
      const denom = 2 * dr * dr + 4 * dg * dg + 3 * db * db;

      if (denom > 1) {
        const idx = i * 4;
        const r = srcRgba[idx];
        const g = srcRgba[idx + 1];
        const b = srcRgba[idx + 2];
        const alphaColor = clamp01((2 * (r - bR) * dr + 4 * (g - bG) * dg + 3 * (b - bB) * db) / denom);
        const err2 =
          2 * (r - (bR + alphaColor * dr)) ** 2 +
          4 * (g - (bG + alphaColor * dg)) ** 2 +
          3 * (b - (bB + alphaColor * db)) ** 2;
        const lineFit = clamp01(1 - err2 / (denom * 0.08 + 1400));
        const sepConf = clamp01((Math.sqrt(denom / 9) - 20) / 45);
        const dirScale = alphaColor > p01 && p01 < 0.42 ? 0.35 : 1;
        const wColor = sepConf * lineFit * edgeUncert * dirScale * 0.86;
        alpha01 = p01 * (1 - wColor) + alphaColor * wColor;
      }
    }
    blended[i] = alpha01;
  }

  const smoothed = smoothEdgeBand(blended, bandMask, rawAlpha, width, height);
  const out = new Uint8ClampedArray(n);
  const shift = (tighten / 30) * 0.28;
  const halfWidth = Math.max(0.03, 0.5 * (1 - 0.92 * (crispness / 100)));
  const invSpan = 1 / (2 * halfWidth);

  for (let i = 0; i < n; i += 1) {
    if (bandMask[i] <= 0.0005) {
      out[i] = rawAlpha[i] >= 128 ? 255 : 0;
      continue;
    }
    const shifted = clamp01(smoothed[i] - shift);
    const t = clamp01((shifted - (0.5 - halfWidth)) * invSpan);
    const s = t * t * (3 - 2 * t);
    out[i] = s < 0.015 ? 0 : s > 0.985 ? 255 : Math.round(s * 255);
  }
  return out;
}
