import { COLOR_PRESETS } from '@/lib/studio/core/presets';
import type { ToneSpec } from '@/lib/studio/core/types';

export interface AutoEnhanceParams {
  lowLum: number;
  highLum: number;
  gainR: number;
  gainG: number;
  gainB: number;
}

function clampChannel(val: number): number {
  return val < 0 ? 0 : val > 255 ? 255 : Math.round(val);
}

/**
 * Computes bounded 1%-99% luminance normalization and Gray-World white balance gains.
 */
export function analyzeAutoEnhance(imageData: {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}): AutoEnhanceParams {
  const { data } = imageData;
  const hist = new Uint32Array(256);
  let totalOpaque = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;

  const stride = data.length > 400000 ? 16 : 4;
  for (let i = 0; i < data.length; i += stride) {
    if (data[i + 3] < 32) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
    hist[lum] += 1;
    sumR += r;
    sumG += g;
    sumB += b;
    totalOpaque += 1;
  }

  if (totalOpaque < 16) {
    return { lowLum: 0, highLum: 255, gainR: 1, gainG: 1, gainB: 1 };
  }

  const lowTarget = Math.floor(totalOpaque * 0.015);
  const highTarget = Math.floor(totalOpaque * 0.985);
  let acc = 0;
  let lowLum = 0;
  let highLum = 255;

  for (let v = 0; v < 256; v += 1) {
    acc += hist[v];
    if (acc >= lowTarget) {
      lowLum = v;
      break;
    }
  }

  acc = 0;
  for (let v = 0; v < 256; v += 1) {
    acc += hist[v];
    if (acc >= highTarget) {
      highLum = v;
      break;
    }
  }

  if (highLum - lowLum < 28) {
    lowLum = Math.max(0, lowLum - 12);
    highLum = Math.min(255, highLum + 12);
  }

  const avgR = Math.max(1, sumR / totalOpaque);
  const avgG = Math.max(1, sumG / totalOpaque);
  const avgB = Math.max(1, sumB / totalOpaque);
  const avgGray = (avgR + avgG + avgB) / 3;
  const clampGain = (g: number) => Math.max(0.88, Math.min(1.14, g));

  return {
    lowLum,
    highLum,
    gainR: clampGain(avgGray / avgR),
    gainG: clampGain(avgGray / avgG),
    gainB: clampGain(avgGray / avgB),
  };
}

export function mergeEffectiveTone(tone: ToneSpec): Omit<ToneSpec, 'autoEnhance' | 'preset'> {
  const presetMeta = COLOR_PRESETS.find((item) => item.id === tone.preset);
  const p = presetMeta?.adjustments || {};
  return {
    brightness: tone.brightness + (p.brightness || 0),
    contrast: tone.contrast + (p.contrast || 0),
    saturation: tone.saturation + (p.saturation || 0),
    warmth: tone.warmth + (p.warmth || 0),
    sharpness: tone.sharpness + (p.sharpness || 0) + (tone.autoEnhance ? 12 : 0),
  };
}

export function applyColorAndTone(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  tone: ToneSpec
): void {
  const eff = mergeEffectiveTone(tone);
  const needsPixelPass =
    tone.autoEnhance ||
    eff.brightness !== 0 ||
    eff.contrast !== 0 ||
    eff.saturation !== 0 ||
    eff.warmth !== 0;

  if (needsPixelPass) {
    const img = ctx.getImageData(0, 0, width, height);
    const { data } = img;
    const auto = tone.autoEnhance ? analyzeAutoEnhance(img) : null;
    const span = auto ? Math.max(1, auto.highLum - auto.lowLum) : 255;

    const brightOffset = eff.brightness * 1.45;
    const contrastFactor = Math.pow((100 + eff.contrast) / 100, 1.35);
    const satFactor = Math.max(0, 1 + eff.saturation / 100);
    const warmShift = eff.warmth * 0.65;

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      if (auto) {
        r = ((r * auto.gainR - auto.lowLum) / span) * 255;
        g = ((g * auto.gainG - auto.lowLum) / span) * 255;
        b = ((b * auto.gainB - auto.lowLum) / span) * 255;
      }

      r = (r + brightOffset + warmShift - 128) * contrastFactor + 128;
      g = (g + brightOffset + warmShift * 0.2 - 128) * contrastFactor + 128;
      b = (b + brightOffset - warmShift - 128) * contrastFactor + 128;

      if (satFactor !== 1) {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = lum + (r - lum) * satFactor;
        g = lum + (g - lum) * satFactor;
        b = lum + (b - lum) * satFactor;
      }

      data[i] = clampChannel(r);
      data[i + 1] = clampChannel(g);
      data[i + 2] = clampChannel(b);
    }

    ctx.putImageData(img, 0, 0);
  }

  if (eff.sharpness > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.28, eff.sharpness / 220);
    ctx.globalCompositeOperation = 'overlay';
    ctx.drawImage(ctx.canvas, 0, 0);
    ctx.restore();
  }
}
