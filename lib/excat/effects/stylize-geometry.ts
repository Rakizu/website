// SPDX-License-Identifier: MIT

import type { EffectDescriptor, ResolvedEffect } from './effect-registry';

const GEO_DEFS: readonly [string, string, string][] = [
  ['fx:split-screen-2', '2-Split Screen', 'Side-by-side dual mirror split'],
  ['fx:split-screen-3', '3-Panel Reels', 'Triple vertical showcase grid'],
  ['fx:split-screen-4', '4-Grid Split', 'Quad collage repeat grid'],
  ['fx:mirror-h', 'Mirror Horizontal', 'Symmetrical horizontal reflection'],
  ['fx:mirror-v', 'Mirror Vertical', 'Symmetrical vertical reflection'],
  ['fx:kaleidoscope', 'Kaleidoscope', 'Radial 6-fold geometric symmetry'],
  ['fx:ripple', 'Water Ripple', 'Time-animated sinusoidal wave warp'],
  ['fx:fisheye', 'Fisheye Lens', 'Wide barrel distortion camera lens'],
  ['fx:pixelate', 'Pixelate Mosaic', 'Crisp retro block mosaic'],
  ['fx:halftone', 'Halftone Comic', 'Dot-matrix print contrast screen'],
  ['fx:emboss', 'Relief Emboss', 'Sculpted 3x3 tactile bevel edge'],
  ['fx:neon-outline', 'Neon Edge', 'Glowing Sobel cyber edge contour'],
  ['fx:posterize', 'Posterize', 'Stepped graphic color bands'],
  ['fx:invert', 'Negative Invert', 'Inverted cinema negative look'],
];

export const GEO_STYLIZE_DESCRIPTORS: readonly EffectDescriptor[] = GEO_DEFS.map(([id, name, description]) => ({
  id,
  name,
  category: 'stylize',
  description,
  params: [{ kind: 'range', key: 'intensity', label: 'Intensity', min: 0, max: 1, step: 0.02, defaultValue: 0.7 }],
}));

function c255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function sampleCopy(copy: Uint8ClampedArray, w: number, h: number, sx: number, sy: number, rgba: Uint8ClampedArray, dst: number): void {
  const x = Math.max(0, Math.min(w - 1, Math.round(sx)));
  const y = Math.max(0, Math.min(h - 1, Math.round(sy)));
  const s = (y * w + x) * 4;
  rgba[dst] = copy[s]; rgba[dst + 1] = copy[s + 1]; rgba[dst + 2] = copy[s + 2];
}

export function applyGeometryStylizeToRgba(rgba: Uint8ClampedArray, w: number, h: number, fx: ResolvedEffect): boolean {
  const k = Math.max(0, Math.min(1, Number(fx.params.intensity ?? 0.7)));
  const tSec = Number(fx.params._timeSec ?? 0);
  const id = fx.effectId;

  if (id === 'fx:invert') {
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = c255(rgba[i] + (255 - 2 * rgba[i]) * k);
      rgba[i + 1] = c255(rgba[i + 1] + (255 - 2 * rgba[i + 1]) * k);
      rgba[i + 2] = c255(rgba[i + 2] + (255 - 2 * rgba[i + 2]) * k);
    }
    return true;
  }
  if (id === 'fx:posterize') {
    const step = 255 / (Math.max(2, Math.round(10 - k * 7)) - 1);
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = Math.round(rgba[i] / step) * step;
      rgba[i + 1] = Math.round(rgba[i + 1] / step) * step;
      rgba[i + 2] = Math.round(rgba[i + 2] / step) * step;
    }
    return true;
  }
  if (id === 'fx:pixelate') {
    const blk = Math.max(2, Math.round(2 + k * 14));
    for (let y = 0; y < h; y += blk) {
      for (let x = 0; x < w; x += blk) {
        const s = (y * w + x) * 4;
        for (let dy = 0; dy < blk && y + dy < h; dy += 1) {
          for (let dx = 0; dx < blk && x + dx < w; dx += 1) {
            const d = ((y + dy) * w + (x + dx)) * 4;
            rgba[d] = rgba[s]; rgba[d + 1] = rgba[s + 1]; rgba[d + 2] = rgba[s + 2];
          }
        }
      }
    }
    return true;
  }
  if (id === 'fx:halftone') {
    const step = Math.max(4, Math.round(6 + k * 6));
    for (let y = 0; y < h; y += 1) {
      const py = (y % step) / step - 0.5;
      for (let x = 0; x < w; x += 1) {
        const px = (x % step) / step - 0.5;
        const i = (y * w + x) * 4;
        const lum = (0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]) / 255;
        const dot = Math.hypot(px, py) <= Math.sqrt(lum) * 0.52 ? 1 : 0.18;
        rgba[i] = c255(rgba[i] * dot); rgba[i + 1] = c255(rgba[i + 1] * dot); rgba[i + 2] = c255(rgba[i + 2] * dot);
      }
    }
    return true;
  }
  if ((id === 'fx:emboss' || id === 'fx:neon-outline') && w > 2 && h > 2) {
    const copy = new Uint8ClampedArray(rgba);
    const neon = id === 'fx:neon-outline';
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const tl = ((y - 1) * w + (x - 1)) * 4, br = ((y + 1) * w + (x + 1)) * 4, i = (y * w + x) * 4;
        if (neon) {
          const edge = Math.abs(copy[br] - copy[tl]) + Math.abs(copy[br + 1] - copy[tl + 1]);
          const glow = Math.min(1, (edge / 220) * (0.6 + k));
          rgba[i] = c255(copy[i] * (1 - k * 0.65) + glow * 32);
          rgba[i + 1] = c255(copy[i + 1] * (1 - k * 0.65) + glow * 235);
          rgba[i + 2] = c255(copy[i + 2] * (1 - k * 0.65) + glow * 255);
        } else {
          for (let ch = 0; ch < 3; ch += 1) rgba[i + ch] = c255(128 + (copy[tl + ch] - copy[br + ch]) * (1 + k * 2));
        }
      }
    }
    return true;
  }
  if (id === 'fx:mirror-h' || id === 'fx:mirror-v' || id === 'fx:split-screen-2' || id === 'fx:split-screen-3' || id === 'fx:split-screen-4') {
    const copy = new Uint8ClampedArray(rgba);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const sx = id === 'fx:mirror-h' && x >= w / 2 ? w - 1 - x : id === 'fx:split-screen-2' ? (x % Math.max(1, Math.floor(w / 2))) : id === 'fx:split-screen-3' ? (x % Math.max(1, Math.floor(w / 3))) * 1.5 : id === 'fx:split-screen-4' ? (x % Math.max(1, Math.floor(w / 2))) * 2 : x;
        const sy = id === 'fx:mirror-v' && y >= h / 2 ? h - 1 - y : id === 'fx:split-screen-4' ? (y % Math.max(1, Math.floor(h / 2))) * 2 : y;
        sampleCopy(copy, w, h, sx, sy, rgba, (y * w + x) * 4);
      }
    }
    return true;
  }
  if (id === 'fx:ripple' || id === 'fx:fisheye' || id === 'fx:kaleidoscope') {
    const copy = new Uint8ClampedArray(rgba);
    const cx = w * 0.5, cy = h * 0.5;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        let sx = x, sy = y;
        if (id === 'fx:ripple') {
          sx = x + Math.sin(y * 0.08 + tSec * 7) * k * 14;
          sy = y + Math.cos(x * 0.06 + tSec * 5) * k * 6;
        } else if (id === 'fx:fisheye') {
          const nx = (x - cx) / Math.max(1, cx), ny = (y - cy) / Math.max(1, cy);
          const r = Math.hypot(nx, ny), f = Math.pow(r, 1 + k * 0.85) / Math.max(0.001, r);
          sx = cx + nx * f * cx; sy = cy + ny * f * cy;
        } else {
          const dx = x - cx, dy = y - cy;
          const r = Math.hypot(dx, dy);
          const seg = (Math.PI * 2) / 6;
          let ang = Math.atan2(dy, dx) % seg;
          if (ang < 0) ang += seg;
          if (ang > seg * 0.5) ang = seg - ang;
          sx = cx + Math.cos(ang + tSec * 0.35) * r;
          sy = cy + Math.sin(ang + tSec * 0.35) * r;
        }
        sampleCopy(copy, w, h, sx, sy, rgba, (y * w + x) * 4);
      }
    }
    return true;
  }
  return false;
}
