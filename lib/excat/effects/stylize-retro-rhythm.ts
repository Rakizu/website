// SPDX-License-Identifier: MIT

import type { EffectDescriptor, ResolvedEffect } from './effect-registry';

const RETRO_DEFS: readonly [string, string, string][] = [
  ['fx:flash', '2-Frame Flash', 'Sharp viral white flash burst'],
  ['fx:strobe', 'Strobe', 'High-energy beat strobe pulse'],
  ['fx:flicker', 'Film Flicker', 'Organic cinema shutter flicker'],
  ['fx:beat-pulse', 'Beat Pulse', 'Periodic rhythmic brightness punch'],
  ['fx:rgb-flash', 'RGB Flash', 'Prismatic channel split + white pop'],
  ['fx:glitch', 'Digital Glitch', 'Time-animated slice tear + RGB split'],
  ['fx:vhs-tracking', 'VHS Tracking', 'Analog tape wave + tracking bar'],
  ['fx:old-film', 'Old Film Super 8', 'Warm grain, scratches & projector dust'],
  ['fx:crt-monitor', 'CRT Monitor', 'Triad phosphor + dark scanline glow'],
  ['fx:tv-static', 'TV Static Snow', 'Animated monochrome analog snow'],
  ['fx:shake', 'Camera Shake', 'Kinetic impact hand-tremor shift'],
  ['fx:impact-zoom', 'Impact Punch', 'Sharp beat impact flash & vignette'],
  ['fx:thermal', 'Thermal Cam', 'Infrared thermal heat-map palette'],
  ['fx:cctv', 'CCTV Monitor', 'Security cam scanline phosphor tint'],
];

export const RETRO_STYLIZE_DESCRIPTORS: readonly EffectDescriptor[] = RETRO_DEFS.map(([id, name, description]) => ({
  id,
  name,
  category: 'stylize',
  description,
  params: [{ kind: 'range', key: 'intensity', label: 'Intensity', min: 0, max: 1, step: 0.02, defaultValue: 0.7 }],
}));

function c255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

export function applyRetroRhythmToRgba(rgba: Uint8ClampedArray, w: number, h: number, fx: ResolvedEffect): boolean {
  const k = Math.max(0, Math.min(1, Number(fx.params.intensity ?? 0.7)));
  const t = Number(fx.params._timeSec ?? 0);
  const id = fx.effectId;

  if (id === 'fx:thermal' || id === 'fx:cctv' || id === 'fx:crt-monitor') {
    for (let y = 0; y < h; y += 1) {
      const scan = y % 2 === 0 ? 1 : 0.72;
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        if (id === 'fx:thermal') {
          const l = (0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]) / 255;
          rgba[i] = c255(Math.min(1, l * 2) * 255);
          rgba[i + 1] = c255(Math.max(0, (l - 0.35) * 1.6) * 255);
          rgba[i + 2] = c255((1 - l) * 200);
        } else if (id === 'fx:cctv') {
          const l = (0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]) * scan;
          rgba[i] = c255(l * 0.82); rgba[i + 1] = c255(l * 0.96); rgba[i + 2] = c255(l * 0.86);
        } else {
          const ch = x % 3;
          rgba[i] = c255(rgba[i] * scan * (ch === 0 ? 1.15 : 0.88));
          rgba[i + 1] = c255(rgba[i + 1] * scan * (ch === 1 ? 1.15 : 0.88));
          rgba[i + 2] = c255(rgba[i + 2] * scan * (ch === 2 ? 1.15 : 0.88));
        }
      }
    }
    return true;
  }

  if (id === 'fx:old-film' || id === 'fx:tv-static') {
    const scratchX = Math.floor(((Math.sin(t * 7.3) + 1) * 0.5) * w);
    const seed = Math.round(t * 24) + 1;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        const hash = ((Math.imul((y * w + x + seed * 31), 1664525) + 1013904223) >>> 24) / 255;
        if (id === 'fx:tv-static') {
          const snow = hash * 255;
          rgba[i] = c255(rgba[i] * (1 - k) + snow * k);
          rgba[i + 1] = c255(rgba[i + 1] * (1 - k) + snow * k);
          rgba[i + 2] = c255(rgba[i + 2] * (1 - k) + snow * k);
        } else {
          const flick = 1 + Math.sin(t * 18) * 0.08 * k;
          const isScratch = Math.abs(x - scratchX) <= 0.6 && hash > 0.45 ? 85 * k : 0;
          const lum = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
          rgba[i] = c255((lum * 1.12 + (hash - 0.5) * 32 * k + isScratch) * flick);
          rgba[i + 1] = c255((lum * 0.98 + (hash - 0.5) * 28 * k + isScratch) * flick);
          rgba[i + 2] = c255((lum * 0.78 + (hash - 0.5) * 24 * k + isScratch) * flick);
        }
      }
    }
    return true;
  }

  if (id === 'fx:glitch' || id === 'fx:vhs-tracking' || id === 'fx:rgb-flash' || id === 'fx:shake') {
    const copy = new Uint8ClampedArray(rgba);
    const band = Math.floor(t * 16);
    const shiftBase = Math.max(2, Math.round(k * 12));
    const trackingY = Math.round(((t * 0.6) % 1) * h);
    for (let y = 0; y < h; y += 1) {
      const tear = id === 'fx:glitch' && ((y + band * 7) % 23 < 5) ? shiftBase * ((y % 2 === 0) ? 1 : -1) : 0;
      const vhs = id === 'fx:vhs-tracking' && Math.abs(y - trackingY) < 10 ? Math.round(Math.sin(y * 0.8 + t * 20) * shiftBase) : 0;
      const dx = tear + vhs + (id === 'fx:shake' ? Math.round(Math.sin(t * 36) * k * 8) : 0);
      const rgbSplit = id === 'fx:rgb-flash' ? Math.round(k * 9) : id === 'fx:vhs-tracking' ? 3 : 0;
      for (let x = 0; x < w; x += 1) {
        const d = (y * w + x) * 4;
        const xr = Math.min(w - 1, Math.max(0, x + dx + rgbSplit));
        const xg = Math.min(w - 1, Math.max(0, x + dx));
        const xb = Math.min(w - 1, Math.max(0, x + dx - rgbSplit));
        const flashAdd = id === 'fx:rgb-flash' ? Math.max(0, 1 - (t % 0.5) * 4) * 90 * k : 0;
        rgba[d] = c255(copy[(y * w + xr) * 4] + flashAdd);
        rgba[d + 1] = c255(copy[(y * w + xg) * 4 + 1] + flashAdd);
        rgba[d + 2] = c255(copy[(y * w + xb) * 4 + 2] + flashAdd);
      }
    }
    return true;
  }

  // Time-driven flash / strobe / flicker / beat-pulse / impact-zoom
  const phase = (t * 2) % 1;
  const boost =
    id === 'fx:flash' ? Math.max(0, 1 - t * 4.5) * 165 * k :
    id === 'fx:strobe' ? (Math.sin(t * 28) > 0.3 ? 110 * k : -45 * k) :
    id === 'fx:flicker' ? Math.sin(t * 24) * 32 * k :
    id === 'fx:impact-zoom' ? Math.max(0, 1 - phase * 3) * 85 * k :
    Math.max(0, 1 - phase * 2.5) * 65 * k;
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = c255(rgba[i] + boost);
    rgba[i + 1] = c255(rgba[i + 1] + boost);
    rgba[i + 2] = c255(rgba[i + 2] + boost);
  }
  return true;
}
