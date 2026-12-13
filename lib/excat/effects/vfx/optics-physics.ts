// SPDX-License-Identifier: MIT

import { evalFbm3D, mirrorUv01 } from '../../core/noise-and-curves';
import type { ResolvedEffect } from '../effect-registry';

function boxBlurFloatRgb(buf: Float32Array, w: number, h: number, rad: number): Float32Array {
  const tmp = new Float32Array(buf.length);
  const out = new Float32Array(buf.length);
  const span = rad * 2 + 1;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let r = 0, g = 0, b = 0;
      for (let k = -rad; k <= rad; k += 1) {
        const sx = Math.max(0, Math.min(w - 1, x + k));
        const idx = (y * w + sx) * 3;
        r += buf[idx]; g += buf[idx + 1]; b += buf[idx + 2];
      }
      const d = (y * w + x) * 3;
      tmp[d] = r / span; tmp[d + 1] = g / span; tmp[d + 2] = b / span;
    }
  }
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let r = 0, g = 0, b = 0;
      for (let k = -rad; k <= rad; k += 1) {
        const sy = Math.max(0, Math.min(h - 1, y + k));
        const idx = (sy * w + x) * 3;
        r += tmp[idx]; g += tmp[idx + 1]; b += tmp[idx + 2];
      }
      const d = (y * w + x) * 3;
      out[d] = r / span; out[d + 1] = g / span; out[d + 2] = b / span;
    }
  }
  return out;
}

/** Deep Glow: Rec.709 soft-knee luminance mask + multi-level pyramid blur + exponential falloff. */
export function applyDeepGlowToRgba(rgba: Uint8ClampedArray, w: number, h: number, threshold = 0.55, intensity = 0.8, falloff = 0.68): void {
  if (w <= 0 || h <= 0) return;
  const safeThr = Math.max(0, Math.min(0.99, Number.isFinite(threshold) ? threshold : 0.55));
  const safeInt = Math.max(0, Math.min(4, Number.isFinite(intensity) ? intensity : 0.8));
  const glow = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i += 1) {
    const p = i * 4;
    const r = rgba[p] / 255, g = rgba[p + 1] / 255, b = rgba[p + 2] / 255;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const knee = Math.max(0, luma - safeThr) / Math.max(luma, 1e-4);
    glow[i * 3] = r * knee; glow[i * 3 + 1] = g * knee; glow[i * 3 + 2] = b * knee;
  }
  let level: Float32Array<ArrayBufferLike> = glow;
  const acc = new Float32Array(glow.length);
  let weight = 1;
  for (const rad of [2, 4, 8]) {
    level = boxBlurFloatRgb(level, w, h, rad);
    for (let j = 0; j < acc.length; j += 1) acc[j] += level[j] * weight;
    weight *= falloff;
  }
  for (let i = 0; i < w * h; i += 1) {
    const p = i * 4, q = i * 3;
    rgba[p] = Math.min(255, Math.round(rgba[p] + acc[q] * safeInt * 255));
    rgba[p + 1] = Math.min(255, Math.round(rgba[p + 1] + acc[q + 1] * safeInt * 255));
    rgba[p + 2] = Math.min(255, Math.round(rgba[p + 2] + acc[q + 2] * safeInt * 255));
  }
}

/** Film Halation: linearize sRGB->Linear, red-orange weights (1.0, 0.25, 0.05), Screen composite. */
export function applyHalationToRgba(rgba: Uint8ClampedArray, w: number, h: number, threshold = 0.62, gammaAmt = 0.75): void {
  if (w <= 0 || h <= 0) return;
  const hot = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i += 1) {
    const p = i * 4;
    hot[i * 3] = Math.max(0, Math.pow(rgba[p] / 255, 2.2) - threshold) * 1.0;
    hot[i * 3 + 1] = Math.max(0, Math.pow(rgba[p + 1] / 255, 2.2) - threshold) * 0.25;
    hot[i * 3 + 2] = Math.max(0, Math.pow(rgba[p + 2] / 255, 2.2) - threshold) * 0.05;
  }
  const blurred = boxBlurFloatRgb(hot, w, h, 5);
  for (let i = 0; i < w * h; i += 1) {
    const p = i * 4;
    for (let ch = 0; ch < 3; ch += 1) {
      const lin = Math.pow(rgba[p + ch] / 255, 2.2);
      const screen = 1 - (1 - lin) * (1 - Math.min(1, blurred[i * 3 + ch] * gammaAmt));
      rgba[p + ch] = Math.min(255, Math.round(Math.pow(Math.max(0, screen), 1 / 2.2) * 255));
    }
  }
}

/** Directional velocity blur C_out(u) = (1/N) * sum I(u - v * s * (i/(N-1) - 0.5)). */
export function applyDirectionalBlurToRgba(rgba: Uint8ClampedArray, w: number, h: number, vxPx: number, vyPx: number, samples = 7): void {
  if (w <= 0 || h <= 0) return;
  const copy = new Uint8ClampedArray(rgba);
  const n = Math.max(3, Math.min(16, Math.round(samples)));
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let sr = 0, sg = 0, sb = 0;
      for (let i = 0; i < n; i += 1) {
        const f = i / (n - 1) - 0.5;
        const sx = Math.max(0, Math.min(w - 1, Math.round(x - vxPx * f)));
        const sy = Math.max(0, Math.min(h - 1, Math.round(y - vyPx * f)));
        const q = (sy * w + sx) * 4;
        sr += copy[q]; sg += copy[q + 1]; sb += copy[q + 2];
      }
      const p = (y * w + x) * 4;
      rgba[p] = Math.round(sr / n);
      rgba[p + 1] = Math.round(sg / n);
      rgba[p + 2] = Math.round(sb / n);
    }
  }
}

/** 3x3 Lucas-Kanade Optical Flow estimator returning average (vx, vy) between frames. */
export function estimateLucasKanadeFlow(prevLuma: Uint8Array, currLuma: Uint8Array, w: number, h: number): { readonly vx: number; readonly vy: number } {
  let sIx2 = 0, sIy2 = 0, sIxIy = 0, sIxIt = 0, sIyIt = 0;
  for (let y = 1; y < h - 1; y += 2) {
    for (let x = 1; x < w - 1; x += 2) {
      const idx = y * w + x;
      const ix = (currLuma[idx + 1] - currLuma[idx - 1]) * 0.5;
      const iy = (currLuma[idx + w] - currLuma[idx - w]) * 0.5;
      const it = currLuma[idx] - prevLuma[idx];
      sIx2 += ix * ix; sIy2 += iy * iy; sIxIy += ix * iy; sIxIt += ix * it; sIyIt += iy * it;
    }
  }
  const det = sIx2 * sIy2 - sIxIy * sIxIy;
  if (Math.abs(det) < 1e-3) return { vx: 0, vy: 0 };
  return {
    vx: Math.max(-24, Math.min(24, (-sIy2 * sIxIt + sIxIy * sIyIt) / det)),
    vy: Math.max(-24, Math.min(24, (sIxIy * sIxIt - sIx2 * sIyIt) / det)),
  };
}

/** Procedural 3D fBm Turbulent Displace distortion with Mirror UV edge wrap. */
export function applyTurbulentDisplaceToRgba(rgba: Uint8ClampedArray, w: number, h: number, ampNorm: number, freq: number, tSec: number): void {
  if (w <= 0 || h <= 0) return;
  const copy = new Uint8ClampedArray(rgba);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const u = x / Math.max(1, w), v = y / Math.max(1, h);
      const dx = evalFbm3D(u * freq, v * freq, tSec) * ampNorm;
      const dy = evalFbm3D((u + 0.37) * freq, (v + 0.71) * freq, tSec) * ampNorm;
      const sx = Math.min(w - 1, Math.floor(mirrorUv01(u + dx) * (w - 1)));
      const sy = Math.min(h - 1, Math.floor(mirrorUv01(v + dy) * (h - 1)));
      const p = (y * w + x) * 4, q = (sy * w + sx) * 4;
      rgba[p] = copy[q]; rgba[p + 1] = copy[q + 1]; rgba[p + 2] = copy[q + 2];
    }
  }
}

export function applyPhysicsVfxToRgba(rgba: Uint8ClampedArray, w: number, h: number, fx: ResolvedEffect): boolean {
  const tSec = Number(fx.params._timeSec ?? 0);
  if (fx.effectId === 'vfx:aura-glow' || fx.effectId === 'vfx:edge-glow' || fx.effectId === 'vfx:sunbeam') {
    applyDeepGlowToRgba(rgba, w, h, 0.5, Number(fx.params.glow_intensity ?? 65) / 100, 0.7);
    return true;
  }
  if (fx.effectId === 'vfx:halo-blur' || fx.effectId === 'vfx:anamorphic-flare' || fx.effectId === 'vfx:film-burn') {
    applyHalationToRgba(rgba, w, h, 0.58, 0.85);
    return true;
  }
  if (fx.effectId === 'vfx:turbulent-displace' || fx.effectId === 'vfx:liquid-warp' || fx.effectId === 'vfx:glass-ripple') {
    applyTurbulentDisplaceToRgba(rgba, w, h, (Number(fx.params.range_amplitude ?? 25) / 100) * 0.06, 4.5, tSec * 1.4);
    return true;
  }
  if (fx.effectId === 'vfx:diamond-zoom' || fx.effectId === 'vfx:oblique-blur' || fx.effectId === 'vfx:rack-focus') {
    const mag = (Number(fx.params.blur_radius ?? fx.params.intensity ?? 45) / 100) * 14;
    applyDirectionalBlurToRgba(rgba, w, h, mag, fx.effectId === 'vfx:oblique-blur' ? mag * 0.6 : 0, 7);
    return true;
  }
  return false;
}
