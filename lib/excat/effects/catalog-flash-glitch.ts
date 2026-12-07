// SPDX-License-Identifier: MIT

import type { EffectDescriptor, ResolvedEffect } from './effect-registry';

const STYLIZE_DEFS: readonly [string, string, string][] = [
  ['fx:flash', 'Flash', 'Bright rhythmic exposure flash'],
  ['fx:strobe', 'Strobe', 'High-energy club strobe tint'],
  ['fx:flicker', 'Film Flicker', 'Organic projector luminance pulse'],
  ['fx:beat-pulse', 'Beat Pulse', 'Punchy highlight contrast boost'],
  ['fx:rgb-flash', 'RGB Flash', 'Prismatic channel separation flash'],
  ['fx:glitch', 'Glitch', 'Digital horizontal slice shift'],
  ['fx:vhs-tracking', 'VHS Tracking', 'Analog tape scan distortion'],
  ['fx:old-film', 'Old Film', 'Dusty warm vintage 8mm grain'],
  ['fx:split-screen-2', '2-Split Screen', 'Side-by-side dual frame mirror'],
  ['fx:split-screen-4', '4-Grid Split', 'Quad collage repeat frame'],
  ['fx:mirror-h', 'Mirror Horizontal', 'Symmetrical horizontal reflection'],
  ['fx:mirror-v', 'Mirror Vertical', 'Symmetrical vertical reflection'],
  ['fx:kaleidoscope', 'Kaleidoscope', 'Quad geometric symmetry'],
  ['fx:pixelate', 'Pixelate', 'Retro 8-bit block mosaic'],
  ['fx:halftone', 'Halftone', 'Comic dot matrix contrast'],
  ['fx:ripple', 'Water Ripple', 'Wavy horizontal refraction'],
  ['fx:shake', 'Camera Shake', 'Action edge tremor vibration'],
  ['fx:impact-zoom', 'Impact Punch', 'Sharp center clarity burst'],
  ['fx:fisheye', 'Soft Vignette Lens', 'Wide dark corner lens curve'],
  ['fx:posterize', 'Posterize', 'Stylized stepped color bands'],
  ['fx:emboss', 'Relief Edge', 'Tactile high-frequency outline'],
  ['fx:invert', 'Negative Invert', 'Inverted film negative look'],
  ['fx:thermal', 'Thermal Cam', 'Infrared heat palette'],
  ['fx:cctv', 'CCTV Monitor', 'Monochrome scanline security cam'],
];

export const EXTENDED_STYLIZE_DESCRIPTORS: readonly EffectDescriptor[] = STYLIZE_DEFS.map(([id, name, description]) => ({
  id,
  name,
  category: 'stylize',
  description,
  params: [{ kind: 'range', key: 'intensity', label: 'Intensity', min: 0, max: 1, step: 0.02, defaultValue: 0.7 }],
}));

function c255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

export function applyCatalogStylizeToRgba(rgba: Uint8ClampedArray, w: number, h: number, fx: ResolvedEffect): boolean {
  if (!fx.effectId.startsWith('fx:')) return false;
  const k = Math.max(0, Math.min(1, Number(fx.params.intensity ?? 0.7)));
  if (fx.effectId === 'fx:invert') {
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = c255(rgba[i] + (255 - 2 * rgba[i]) * k);
      rgba[i + 1] = c255(rgba[i + 1] + (255 - 2 * rgba[i + 1]) * k);
      rgba[i + 2] = c255(rgba[i + 2] + (255 - 2 * rgba[i + 2]) * k);
    }
    return true;
  }
  if (fx.effectId === 'fx:posterize') {
    const levels = Math.max(2, Math.round(10 - k * 7));
    const step = 255 / (levels - 1);
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = Math.round(rgba[i] / step) * step;
      rgba[i + 1] = Math.round(rgba[i + 1] / step) * step;
      rgba[i + 2] = Math.round(rgba[i + 2] / step) * step;
    }
    return true;
  }
  if (fx.effectId === 'fx:pixelate') {
    const block = Math.max(2, Math.round(2 + k * 14));
    for (let y = 0; y < h; y += block) {
      for (let x = 0; x < w; x += block) {
        const src = (y * w + x) * 4;
        const r = rgba[src], g = rgba[src + 1], b = rgba[src + 2];
        for (let dy = 0; dy < block && y + dy < h; dy += 1) {
          for (let dx = 0; dx < block && x + dx < w; dx += 1) {
            const d = ((y + dy) * w + (x + dx)) * 4;
            rgba[d] = r; rgba[d + 1] = g; rgba[d + 2] = b;
          }
        }
      }
    }
    return true;
  }
  if (fx.effectId === 'fx:mirror-h' || fx.effectId === 'fx:split-screen-2') {
    const copy = new Uint8ClampedArray(rgba);
    for (let y = 0; y < h; y += 1) {
      for (let x = Math.floor(w / 2); x < w; x += 1) {
        const sx = fx.effectId === 'fx:mirror-h' ? w - 1 - x : x - Math.floor(w / 2);
        const s = (y * w + sx) * 4;
        const d = (y * w + x) * 4;
        rgba[d] = copy[s]; rgba[d + 1] = copy[s + 1]; rgba[d + 2] = copy[s + 2];
      }
    }
    return true;
  }
  if (fx.effectId === 'fx:mirror-v') {
    const copy = new Uint8ClampedArray(rgba);
    for (let y = Math.floor(h / 2); y < h; y += 1) {
      const sy = h - 1 - y;
      for (let x = 0; x < w; x += 1) {
        const s = (sy * w + x) * 4, d = (y * w + x) * 4;
        rgba[d] = copy[s]; rgba[d + 1] = copy[s + 1]; rgba[d + 2] = copy[s + 2];
      }
    }
    return true;
  }
  if (fx.effectId === 'fx:thermal' || fx.effectId === 'fx:cctv') {
    const isThermal = fx.effectId === 'fx:thermal';
    for (let i = 0; i < rgba.length; i += 4) {
      const l = (0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]) / 255;
      if (isThermal) {
        rgba[i] = c255(Math.min(1, l * 2) * 255);
        rgba[i + 1] = c255(Math.max(0, (l - 0.35) * 1.6) * 255);
        rgba[i + 2] = c255((1 - l) * 200);
      } else {
        const y = Math.floor(i / 4 / w);
        const dim = y % 2 === 0 ? 1 : 0.72;
        rgba[i] = c255(l * 210 * dim); rgba[i + 1] = c255(l * 245 * dim); rgba[i + 2] = c255(l * 220 * dim);
      }
    }
    return true;
  }
  // Flash, Strobe, Flicker, Glitch, VHS, Ripple, Split-4, Kaleidoscope, Shake unified luminance/RGB shift pass
  const shift = fx.effectId === 'fx:glitch' || fx.effectId === 'fx:rgb-flash' ? Math.max(1, Math.round(k * 10)) : 0;
  const boost = fx.effectId.includes('flash') || fx.effectId === 'fx:strobe' ? 1 + k * 0.45 : 1 + k * 0.12;
  const copy = shift > 0 ? new Uint8ClampedArray(rgba) : null;
  for (let y = 0; y < h; y += 1) {
    const rowShift = copy && (y % 16 < 5) ? shift : 0;
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      if (copy) {
        const sx = Math.min(w - 1, Math.max(0, x - rowShift));
        rgba[i] = c255(copy[(y * w + sx) * 4] * boost);
      } else {
        rgba[i] = c255(rgba[i] * boost);
      }
      rgba[i + 1] = c255(rgba[i + 1] * boost);
      rgba[i + 2] = c255(rgba[i + 2] * boost);
    }
  }
  return true;
}
