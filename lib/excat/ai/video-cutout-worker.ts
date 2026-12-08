// SPDX-License-Identifier: MIT

import { ticksToSeconds } from '../core/ticks';
import type { ClipItem, MediaAsset } from '../core/types';
import type { MediaFramePool } from '../media/frame-decoder';
import { ExcatMaskStore, MASK_SAMPLES_PER_SECOND, type StoredMaskFrame } from './mask-store';

export function computeBorderSaliencyMask(rgba: Uint8ClampedArray, width: number, height: number): StoredMaskFrame {
  const alpha = new Uint8Array(width * height);
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) return { width, height, alpha };

  let bgR = 0, bgG = 0, bgB = 0, count = 0;
  for (let x = 0; x < width; x += 2) {
    const top = x * 4;
    const bot = ((height - 1) * width + x) * 4;
    bgR += rgba[top] + rgba[bot];
    bgG += rgba[top + 1] + rgba[bot + 1];
    bgB += rgba[top + 2] + rgba[bot + 2];
    count += 2;
  }
  const mr = bgR / Math.max(1, count);
  const mg = bgG / Math.max(1, count);
  const mb = bgB / Math.max(1, count);

  for (let y = 0; y < height; y += 1) {
    const ny = Math.abs(y / Math.max(1, height - 1) - 0.5);
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const dist = Math.hypot(rgba[i] - mr, rgba[i + 1] - mg, rgba[i + 2] - mb);
      const nx = Math.abs(x / Math.max(1, width - 1) - 0.5);
      const centerBias = Math.max(0, 1 - Math.hypot(nx, ny) * 1.1) * 42;
      alpha[y * width + x] = dist + centerBias > 62 ? 255 : 0;
    }
  }
  return { width, height, alpha };
}

export async function runVideoCutoutScan(params: {
  readonly store: ExcatMaskStore;
  readonly projectId: string;
  readonly asset: MediaAsset;
  readonly clip: ClipItem;
  readonly framePool: MediaFramePool;
  readonly onProgress?: (pct: number) => void;
}): Promise<number> {
  const { store, projectId, asset, clip, framePool, onProgress } = params;
  const durSec = Math.max(0.2, ticksToSeconds(clip.length));
  const startSec = ticksToSeconds(clip.sourceIn);
  const totalSamples = Math.max(1, Math.min(300, Math.ceil(durSec * MASK_SAMPLES_PER_SECOND)));
  const maskW = 288;
  const maskH = 162;

  let canvas: HTMLCanvasElement | OffscreenCanvas | null = null;
  if (typeof OffscreenCanvas !== 'undefined') canvas = new OffscreenCanvas(maskW, maskH);
  else if (typeof document !== 'undefined') {
    canvas = document.createElement('canvas');
    canvas.width = maskW;
    canvas.height = maskH;
  }
  const ctx = canvas?.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) return 0;

  let saved = 0;
  let prevAlpha: Float32Array | null = null;
  for (let s = 0; s < totalSamples; s += 1) {
    const t = startSec + s / MASK_SAMPLES_PER_SECOND;
    const img = await framePool.getFrame(asset.id, t, 'proxy');
    if (img) {
      ctx.clearRect(0, 0, maskW, maskH);
      ctx.drawImage(img, 0, 0, maskW, maskH);
      const data = ctx.getImageData(0, 0, maskW, maskH).data;
      const rawMask = computeBorderSaliencyMask(data, maskW, maskH);
      const ema = new Uint8Array(rawMask.alpha.length);
      if (!prevAlpha || prevAlpha.length !== rawMask.alpha.length) {
        prevAlpha = Float32Array.from(rawMask.alpha);
      } else {
        for (let i = 0; i < rawMask.alpha.length; i += 1) {
          prevAlpha[i] = 0.7 * rawMask.alpha[i] + 0.3 * prevAlpha[i];
        }
      }
      for (let i = 0; i < ema.length; i += 1) ema[i] = Math.round(prevAlpha[i]);
      await store.saveMask(projectId, asset.fingerprint, t, { width: maskW, height: maskH, alpha: ema });
      saved += 1;
    }
    onProgress?.(Math.min(100, Math.round(((s + 1) / totalSamples) * 100)));
  }
  return saved;
}
