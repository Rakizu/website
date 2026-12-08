// SPDX-License-Identifier: MIT

import type { ProxyFrameSample } from './temporal-state';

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

  // Aura / Neon Outline / Sticker Stroke via morphological boundary detection on proxy mask
  const rad = Math.max(1, Math.min(4, Math.round((opts.strokeSize / 50) * 3) + 1));
  const color = opts.effectId === 'body:fire-aura'
    ? 'rgba(255, 110, 28, 0.88)'
    : opts.effectId === 'body:white-stroke'
      ? 'rgba(255, 255, 255, 0.96)'
      : opts.effectId === 'body:rainbow-outline'
        ? `hsl(${(opts.timeSec * 140) % 360}, 95%, 62%)`
        : 'rgba(0, 232, 240, 0.9)';

  ctx.save();
  ctx.globalAlpha = Math.max(0.25, opts.glow / 100);
  ctx.fillStyle = color;
  for (let y = rad; y < proxyH - rad; y += 1) {
    for (let x = rad; x < proxyW - rad; x += 1) {
      if (smoothedAlpha[y * proxyW + x] > 128) continue;
      const touches = smoothedAlpha[(y - rad) * proxyW + x] > 128
        || smoothedAlpha[(y + rad) * proxyW + x] > 128
        || smoothedAlpha[y * proxyW + (x - rad)] > 128
        || smoothedAlpha[y * proxyW + (x + rad)] > 128;
      if (touches) ctx.fillRect(x * scaleX, y * scaleY, Math.max(2, scaleX * 1.4), Math.max(2, scaleY * 1.4));
    }
  }
  ctx.restore();
}
