// SPDX-License-Identifier: MIT

import { evalFbm3D } from '../core/noise-and-curves';
import type { ProxyFrameSample } from './temporal-state';

/** 2-pass Chamfer Euclidean-approx Signed Distance Field (positive outside mask, 0 inside). */
export function computeMaskSdf2D(alpha: Uint8Array, w: number, h: number): Float32Array {
  const inf = w + h;
  const dist = new Float32Array(w * h);
  for (let i = 0; i < w * h; i += 1) dist[i] = alpha[i] > 128 ? 0 : inf;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      if (dist[i] === 0) continue;
      if (x > 0) dist[i] = Math.min(dist[i], dist[i - 1] + 1);
      if (y > 0) dist[i] = Math.min(dist[i], dist[i - w] + 1);
      if (x > 0 && y > 0) dist[i] = Math.min(dist[i], dist[i - w - 1] + 1.414);
    }
  }
  for (let y = h - 1; y >= 0; y -= 1) {
    for (let x = w - 1; x >= 0; x -= 1) {
      const i = y * w + x;
      if (x + 1 < w) dist[i] = Math.min(dist[i], dist[i + 1] + 1);
      if (y + 1 < h) dist[i] = Math.min(dist[i], dist[i + w] + 1);
      if (x + 1 < w && y + 1 < h) dist[i] = Math.min(dist[i], dist[i + w + 1] + 1.414);
    }
  }
  return dist;
}

export interface BodyFxOptions {
  readonly effectId: string;
  readonly strokeSize: number;
  readonly glow: number;
  readonly trailCount: number;
  readonly mosaicSize: number;
  readonly timeSec: number;
}

function findMaskHeadBox(alpha: Uint8Array, w: number, h: number): { x: number; y: number; w: number; h: number } | null {
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (alpha[y * w + x] > 128) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return null;
  const bodyW = maxX - minX;
  const bodyH = maxY - minY;
  return { x: minX + bodyW * 0.25, y: minY, w: bodyW * 0.5, h: Math.max(8, bodyH * 0.28) };
}

/** Renders silhouette outlines, temporal trails, or face censor overlays cleanly onto target Canvas2D. */
export function renderBodyEffectLayer(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  outW: number,
  outH: number,
  smoothedAlpha: Uint8Array,
  history: readonly ProxyFrameSample[],
  proxyW: number,
  proxyH: number,
  opts: BodyFxOptions
): void {
  if (proxyW <= 0 || proxyH <= 0 || smoothedAlpha.length < proxyW * proxyH) return;
  const scaleX = outW / proxyW;
  const scaleY = outH / proxyH;

  if (opts.effectId === 'body:censored-mosaic' || opts.effectId === 'body:pixel-face' || opts.effectId === 'body:auto-track-mosaic' || opts.effectId === 'body:dynamic-glitch-mask') {
    const box = findMaskHeadBox(smoothedAlpha, proxyW, proxyH);
    if (!box) return;
    const cell = Math.max(5, Math.round(opts.mosaicSize));
    const bx = Math.round(box.x * scaleX);
    const by = Math.round(box.y * scaleY);
    const bw = Math.max(12, Math.round(box.w * scaleX));
    const bh = Math.max(12, Math.round(box.h * scaleY));
    ctx.save();
    for (let y = by; y < by + bh; y += cell) {
      for (let x = bx; x < bx + bw; x += cell) {
        const shade = 40 + ((x * 13 + y * 7) % 140);
        ctx.fillStyle = opts.effectId === 'body:dynamic-glitch-mask'
          ? `rgba(${shade}, ${(shade * 2) % 255}, 255, 0.85)`
          : `rgb(${shade}, ${shade}, ${shade})`;
        ctx.fillRect(x, y, Math.min(cell, bx + bw - x), Math.min(cell, by + bh - y));
      }
    }
    ctx.restore();
    return;
  }

  if (opts.effectId === 'body:echo-clone' || opts.effectId === 'body:ghost-trail' || opts.effectId === 'body:shadow-clone' || opts.effectId === 'body:dynamic-neon-trail') {
    const count = Math.min(history.length - 1, Math.max(1, opts.trailCount));
    ctx.save();
    for (let t = 0; t < count; t += 1) {
      const sample = history[history.length - 2 - t];
      if (!sample) continue;
      ctx.globalAlpha = ((opts.glow / 100) * (count - t)) / (count + 1);
      ctx.fillStyle = opts.effectId === 'body:dynamic-neon-trail'
        ? `hsl(${(opts.timeSec * 120 + t * 55) % 360}, 90%, 60%)`
        : 'rgba(0, 212, 218, 0.55)';
      const step = Math.max(2, Math.round(proxyW / 80));
      for (let y = 0; y < proxyH; y += step) {
        for (let x = 0; x < proxyW; x += step) {
          if (sample.maskAlpha[y * proxyW + x] > 128) {
            ctx.fillRect((x + (t + 1) * 4) * scaleX, y * scaleY, step * scaleX + 1, step * scaleY + 1);
          }
        }
      }
    }
    ctx.restore();
    return;
  }

  // Saber SDF Outline via Chamfer SDF + Inverse-Power Decay E(u) = k / (|d + beta*fBm| + eps)^gamma
  const sdf = computeMaskSdf2D(smoothedAlpha, proxyW, proxyH);
  const kEnergy = Math.max(0.4, (opts.strokeSize / 18) * 1.4);
  const glowScale = Math.max(0.25, opts.glow / 100);
  const isFire = opts.effectId === 'body:fire-aura';
  const isRainbow = opts.effectId === 'body:rainbow-outline';
  const isWhite = opts.effectId === 'body:white-stroke';
  const coreRgb: readonly [number, number, number] = isFire ? [255, 220, 140] : isWhite ? [255, 255, 255] : [220, 252, 255];
  const glowRgb: readonly [number, number, number] = isFire ? [255, 85, 20] : isWhite ? [210, 225, 255] : [0, 212, 240];

  ctx.save();
  for (let y = 0; y < proxyH; y += 1) {
    for (let x = 0; x < proxyW; x += 1) {
      const d = sdf[y * proxyW + x];
      if (d <= 0 || d > Math.max(4, opts.strokeSize * 0.55)) continue;
      const jitter = opts.effectId === 'body:electric-aura' || isFire ? evalFbm3D((x / proxyW) * 8, (y / proxyH) * 8, opts.timeSec * 3) * 1.3 : 0;
      const e = Math.min(1, kEnergy / Math.pow(Math.abs(d + jitter) + 0.65, 1.35));
      const eHalf = Math.sqrt(e);
      if (e * glowScale < 0.06) continue;
      if (isRainbow) {
        ctx.fillStyle = `hsla(${(opts.timeSec * 140 + d * 18) % 360}, 95%, 62%, ${Math.min(1, e * glowScale)})`;
      } else {
        const r = Math.min(255, Math.round(coreRgb[0] * e * 0.55 + glowRgb[0] * eHalf * 0.65));
        const g = Math.min(255, Math.round(coreRgb[1] * e * 0.55 + glowRgb[1] * eHalf * 0.65));
        const b = Math.min(255, Math.round(coreRgb[2] * e * 0.55 + glowRgb[2] * eHalf * 0.65));
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(1, eHalf * glowScale)})`;
      }
      ctx.fillRect(x * scaleX, y * scaleY, Math.max(1.5, scaleX * 1.15), Math.max(1.5, scaleY * 1.15));
    }
  }
  ctx.restore();
}
