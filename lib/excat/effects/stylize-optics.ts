// SPDX-License-Identifier: MIT

import type { EffectDescriptor, ResolvedEffect } from './effect-registry';

const OPTIC_DEFS: readonly [string, string, string][] = [
  ['fx:halation', 'Halation Glow', 'Warm crimson film highlight halation'],
  ['fx:corona-glow', 'Corona Dream', 'Soft ethereal bloom across highlights'],
  ['fx:lens-flare', 'Anamorphic Flare', 'Warm horizontal optical streak flare'],
  ['fx:blur-frame', 'Blur Frame', 'Soft defocused edge border framing'],
  ['fx:motion-blur', 'Motion Blur', 'Directional horizontal streak blur'],
  ['fx:radial-blur', 'Radial Zoom Blur', 'Spin-out focal center speed blur'],
  ['fx:tilt-shift', 'Tilt-Shift Mini', 'Selective horizontal plane focus blur'],
  ['fx:hdr-clarity', 'HDR Clarity', 'Crisp local tone contrast & punch'],
];

export const OPTIC_STYLIZE_DESCRIPTORS: readonly EffectDescriptor[] = OPTIC_DEFS.map(([id, name, description]) => ({
  id,
  name,
  category: 'stylize',
  description,
  params: [{ kind: 'range', key: 'intensity', label: 'Intensity', min: 0, max: 1, step: 0.02, defaultValue: 0.65 }],
}));

function c255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

export function applyOpticStylizeToRgba(rgba: Uint8ClampedArray, w: number, h: number, fx: ResolvedEffect): boolean {
  const k = Math.max(0, Math.min(1, Number(fx.params.intensity ?? 0.65)));
  const id = fx.effectId;
  if (id === 'fx:halation' || id === 'fx:corona-glow') {
    const isHal = id === 'fx:halation';
    const copy = new Uint8ClampedArray(rgba);
    const radius = Math.max(2, Math.round(k * 6));
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        let br = 0, bg = 0, bb = 0;
        const taps = 4;
        for (const ox of [-radius, radius]) {
          const sx = Math.max(0, Math.min(w - 1, x + ox));
          const sy = Math.max(0, Math.min(h - 1, y + (ox > 0 ? radius : -radius)));
          const s1 = (y * w + sx) * 4, s2 = (sy * w + x) * 4;
          for (const si of [s1, s2]) {
            const lum = (0.299 * copy[si] + 0.587 * copy[si + 1] + 0.114 * copy[si + 2]) / 255;
            if (lum > 0.68) { br += copy[si]; bg += copy[si + 1]; bb += copy[si + 2]; }
          }
        }
        const i = (y * w + x) * 4;
        const g = (1 / taps) * k * (isHal ? 0.65 : 0.5);
        rgba[i] = c255(copy[i] + br * g * (isHal ? 1.25 : 1));
        rgba[i + 1] = c255(copy[i + 1] + bg * g * (isHal ? 0.45 : 1));
        rgba[i + 2] = c255(copy[i + 2] + bb * g * (isHal ? 0.25 : 1.08));
      }
    }
    return true;
  }
  if (id === 'fx:lens-flare') {
    const cy = Math.round(h * 0.34);
    for (let y = 0; y < h; y += 1) {
      const streak = Math.exp(-Math.abs(y - cy) / Math.max(4, h * 0.04)) * k;
      if (streak < 0.01) continue;
      for (let x = 0; x < w; x += 1) {
        const horiz = Math.max(0, 1 - Math.abs(x / Math.max(1, w) - 0.5) * 1.4);
        const add = streak * horiz * 145;
        const i = (y * w + x) * 4;
        rgba[i] = c255(rgba[i] + add * 1.15);
        rgba[i + 1] = c255(rgba[i + 1] + add * 0.9);
        rgba[i + 2] = c255(rgba[i + 2] + add * 0.55);
      }
    }
    return true;
  }
  if (id === 'fx:motion-blur' || id === 'fx:radial-blur' || id === 'fx:tilt-shift' || id === 'fx:blur-frame') {
    const copy = new Uint8ClampedArray(rgba);
    const maxSpan = Math.max(2, Math.round(k * 8));
    for (let y = 0; y < h; y += 1) {
      const ny = y / Math.max(1, h - 1);
      const band = id === 'fx:tilt-shift' ? Math.max(0, Math.abs(ny - 0.5) * 2 - 0.28) : 1;
      for (let x = 0; x < w; x += 1) {
        const nx = x / Math.max(1, w - 1);
        const edgeDist = id === 'fx:blur-frame' ? Math.max(Math.abs(nx - 0.5), Math.abs(ny - 0.5)) * 2 : 1;
        if (id === 'fx:blur-frame' && edgeDist < 0.72) continue;
        let dx = id === 'fx:radial-blur' ? (nx - 0.5) * maxSpan * 1.6 : maxSpan * band;
        let dy = id === 'fx:radial-blur' ? (ny - 0.5) * maxSpan * 1.6 : id === 'fx:tilt-shift' ? maxSpan * band : 0;
        if (id === 'fx:blur-frame') { dx = maxSpan * 1.2; dy = maxSpan * 1.2; }
        let r = 0, g = 0, b = 0;
        for (const s of [-1, -0.5, 0, 0.5, 1]) {
          const sx = Math.max(0, Math.min(w - 1, Math.round(x + dx * s)));
          const sy = Math.max(0, Math.min(h - 1, Math.round(y + dy * s)));
          const p = (sy * w + sx) * 4;
          r += copy[p]; g += copy[p + 1]; b += copy[p + 2];
        }
        const i = (y * w + x) * 4;
        rgba[i] = c255(r / 5); rgba[i + 1] = c255(g / 5); rgba[i + 2] = c255(b / 5);
      }
    }
    return true;
  }
  if (id === 'fx:hdr-clarity') {
    const copy = new Uint8ClampedArray(rgba);
    const boost = 1 + k * 0.48;
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const c = (y * w + x) * 4;
        for (let ch = 0; ch < 3; ch += 1) {
          const local = (copy[c - 4 + ch] + copy[c + 4 + ch] + copy[c - w * 4 + ch] + copy[c + w * 4 + ch]) * 0.25;
          const v = copy[c + ch] + (copy[c + ch] - local) * k * 1.25;
          rgba[c + ch] = c255((v - 127.5) * boost + 127.5);
        }
      }
    }
    return true;
  }
  return false;
}
