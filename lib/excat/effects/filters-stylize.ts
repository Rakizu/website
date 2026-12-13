// SPDX-License-Identifier: MIT

import { applyCatalogStylizeToRgba } from './catalog-flash-glitch';
import type { EffectDescriptor, ResolvedEffect } from './effect-registry';

export const STYLIZE_EFFECT_DESCRIPTORS: readonly EffectDescriptor[] = [
  {
    id: 'stylize:blur',
    name: 'Gaussian Blur',
    category: 'stylize',
    description: 'Smooth radial softness',
    params: [{ kind: 'range', key: 'radius', label: 'Radius', min: 0, max: 40, step: 0.5, defaultValue: 6 }],
  },
  {
    id: 'stylize:sharpen',
    name: 'Sharpen',
    category: 'stylize',
    description: 'Crisp luminance edge enhancement',
    params: [{ kind: 'range', key: 'amount', label: 'Amount', min: 0, max: 1, step: 0.02, defaultValue: 0.35 }],
  },
  {
    id: 'stylize:grain',
    name: 'Film Grain',
    category: 'stylize',
    description: 'Deterministic organic cinema grain',
    params: [{ kind: 'range', key: 'amount', label: 'Amount', min: 0, max: 1, step: 0.02, defaultValue: 0.25 }],
  },
  {
    id: 'stylize:chromatic',
    name: 'Chromatic Aberration',
    category: 'stylize',
    description: 'Subtle lens color fringe',
    params: [{ kind: 'range', key: 'shift', label: 'Shift px', min: 0, max: 16, step: 1, defaultValue: 2 }],
  },
  {
    id: 'stylize:retro',
    name: 'Retro Scanlines',
    category: 'stylize',
    description: 'VHS fade and horizontal scanlines',
    params: [
      { kind: 'range', key: 'scanlines', label: 'Scanlines', min: 0, max: 1, step: 0.05, defaultValue: 0.4 },
      { kind: 'range', key: 'fade', label: 'Fade', min: 0, max: 1, step: 0.05, defaultValue: 0.25 },
    ],
  },
  {
    id: 'key:chroma',
    name: 'Chroma Key',
    category: 'key',
    description: 'Remove green/blue screen backdrop cleanly',
    params: [
      { kind: 'color', key: 'keyColor', label: 'Key Color', defaultValue: '#00FF00' },
      { kind: 'range', key: 'similarity', label: 'Similarity', min: 0, max: 1, step: 0.01, defaultValue: 0.32 },
      { kind: 'range', key: 'smoothness', label: 'Smoothness', min: 0, max: 1, step: 0.01, defaultValue: 0.12 },
      { kind: 'range', key: 'spill', label: 'Spill Suppress', min: 0, max: 1, step: 0.01, defaultValue: 0.5 },
    ],
  },
];

function parseHexRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  if (c.length === 6) {
    const [r, g, b] = [Number.parseInt(c.slice(0, 2), 16), Number.parseInt(c.slice(2, 4), 16), Number.parseInt(c.slice(4, 6), 16)];
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
  }
  return [0, 255, 0];
}

function rgbToCbCr(r: number, g: number, b: number): [number, number] {
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return [cb, cr];
}

export function applyChromaKeyToRgba(
  rgba: Uint8ClampedArray,
  keyHex: string,
  similarity: number,
  smoothness: number,
  spill: number
): void {
  const [kr, kg, kb] = parseHexRgb(keyHex);
  const [kCb, kCr] = rgbToCbCr(kr, kg, kb);
  const greenDominant = kg >= kr && kg >= kb;
  const simMax = Math.max(4, similarity * 140);
  const smoothSpan = Math.max(2, smoothness * 90);

  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const [cb, cr] = rgbToCbCr(r, g, b);
    const dist = Math.hypot(cb - kCb, cr - kCr);
    let maskAlpha = 1;
    if (dist <= simMax) maskAlpha = 0;
    else if (dist < simMax + smoothSpan) maskAlpha = (dist - simMax) / smoothSpan;

    rgba[i + 3] = Math.round(rgba[i + 3] * maskAlpha);
    if (spill > 0 && maskAlpha > 0 && maskAlpha < 1) {
      if (greenDominant && g > (r + b) * 0.5) {
        rgba[i + 1] = Math.round(g - (g - (r + b) * 0.5) * spill);
      } else if (!greenDominant && b > (r + g) * 0.5) {
        rgba[i + 2] = Math.round(b - (b - (r + g) * 0.5) * spill);
      }
    }
  }
}

export function applyStylizeEffectsToRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  effects: readonly ResolvedEffect[]
): void {
  for (const fx of effects) {
    if (fx.effectId === 'key:chroma') {
      applyChromaKeyToRgba(
        rgba,
        String(fx.params.keyColor ?? '#00FF00'),
        Number(fx.params.similarity ?? 0.32),
        Number(fx.params.smoothness ?? 0.12),
        Number(fx.params.spill ?? 0.5)
      );
    } else if (fx.effectId === 'stylize:retro') {
      const scan = Number(fx.params.scanlines ?? 0.4);
      const fade = Number(fx.params.fade ?? 0.25) * 32;
      for (let y = 0; y < height; y += 1) {
        const lineDim = y % 2 === 1 ? 1 - scan * 0.38 : 1;
        for (let x = 0; x < width; x += 1) {
          const i = (y * width + x) * 4;
          rgba[i] = Math.min(255, Math.round(rgba[i] * lineDim + fade));
          rgba[i + 1] = Math.min(255, Math.round(rgba[i + 1] * lineDim + fade));
          rgba[i + 2] = Math.min(255, Math.round(rgba[i + 2] * lineDim + fade));
        }
      }
    } else if (fx.effectId === 'stylize:chromatic') {
      const shift = Math.max(0, Number(fx.params.shift ?? 2));
      if (shift > 0) {
        const copy = new Uint8ClampedArray(rgba);
        for (let y = 0; y < height; y += 1) {
          const ny = y / Math.max(1, height - 1) - 0.5;
          for (let x = 0; x < width; x += 1) {
            const nx = x / Math.max(1, width - 1) - 0.5;
            const scale = Math.max(0.15, (nx * nx + ny * ny) * 3.2) * shift * 2;
            const ox = Math.round(nx * scale), oy = Math.round(ny * scale);
            const dst = (y * width + x) * 4;
            const xr = Math.max(0, Math.min(width - 1, x + ox)), yr = Math.max(0, Math.min(height - 1, y + oy));
            const xb = Math.max(0, Math.min(width - 1, x - ox)), yb = Math.max(0, Math.min(height - 1, y - oy));
            rgba[dst] = copy[(yr * width + xr) * 4];
            rgba[dst + 2] = copy[(yb * width + xb) * 4 + 2];
          }
        }
      }
    } else if (fx.effectId === 'stylize:grain') {
      const amp = Number(fx.params.amount ?? 0.25) * 38;
      for (let i = 0; i < rgba.length; i += 4) {
        const h = ((Math.imul((i >> 2) + 1, 1103515245) + 12345) >>> 16) & 255;
        const delta = (h / 255 - 0.5) * amp;
        rgba[i] = Math.max(0, Math.min(255, Math.round(rgba[i] + delta)));
        rgba[i + 1] = Math.max(0, Math.min(255, Math.round(rgba[i + 1] + delta)));
        rgba[i + 2] = Math.max(0, Math.min(255, Math.round(rgba[i + 2] + delta)));
      }
    } else if (fx.effectId === 'stylize:sharpen') {
      const amt = Math.max(0, Number(fx.params.amount ?? 0.35)) * 1.4;
      if (amt > 0.01 && width > 2 && height > 2) {
        const copy = new Uint8ClampedArray(rgba);
        for (let y = 1; y < height - 1; y += 1) {
          for (let x = 1; x < width - 1; x += 1) {
            const c = (y * width + x) * 4;
            for (let ch = 0; ch < 3; ch += 1) {
              const avg = (copy[c - 4 + ch] + copy[c + 4 + ch] + copy[c - width * 4 + ch] + copy[c + width * 4 + ch]) * 0.25;
              rgba[c + ch] = Math.max(0, Math.min(255, Math.round(copy[c + ch] + (copy[c + ch] - avg) * amt)));
            }
          }
        }
      }
    } else {
      applyCatalogStylizeToRgba(rgba, width, height, fx);
    }
  }
}
