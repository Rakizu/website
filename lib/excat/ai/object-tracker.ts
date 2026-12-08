// SPDX-License-Identifier: MIT

import type { Keyframe } from '../core/types';

export interface ProxyGrayFrame {
  readonly width: number;
  readonly height: number;
  readonly luma: Uint8Array;
}

export interface TrackedAnchorSample {
  readonly u: number;
  readonly cxNorm: number;
  readonly cyNorm: number;
  readonly dx: number;
  readonly dy: number;
}

export function downsampleToProxyLuma(rgba: Uint8ClampedArray, srcW: number, srcH: number, targetW = 288): ProxyGrayFrame {
  const w = Math.min(320, Math.max(64, Math.min(targetW, srcW)));
  const h = Math.max(36, Math.round((w * srcH) / Math.max(1, srcW)));
  const luma = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    const sy = Math.min(srcH - 1, Math.floor((y * srcH) / h));
    for (let x = 0; x < w; x += 1) {
      const sx = Math.min(srcW - 1, Math.floor((x * srcW) / w));
      const idx = (sy * srcW + sx) * 4;
      luma[y * w + x] = Math.round(0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2]);
    }
  }
  return { width: w, height: h, luma };
}

/** Proxy-resolution block-SAD object tracker producing normalized 0..1 keyframe tracks. */
export function trackObjectAcrossProxyFrames(
  frames: readonly ProxyGrayFrame[],
  initialAnchor: { readonly cxNorm: number; readonly cyNorm: number }
): TrackedAnchorSample[] {
  if (frames.length === 0) return [];
  const samples: TrackedAnchorSample[] = [{ u: 0, cxNorm: initialAnchor.cxNorm, cyNorm: initialAnchor.cyNorm, dx: 0, dy: 0 }];
  let curX = initialAnchor.cxNorm;
  let curY = initialAnchor.cyNorm;
  const halfBox = 12;
  const searchRad = 10;

  for (let f = 1; f < frames.length; f += 1) {
    const prev = frames[f - 1];
    const curr = frames[f];
    const px = Math.round(((curX + 1) * 0.5) * prev.width);
    const py = Math.round(((curY + 1) * 0.5) * prev.height);

    let bestDx = 0;
    let bestDy = 0;
    let bestSad = Infinity;
    for (let dy = -searchRad; dy <= searchRad; dy += 2) {
      for (let dx = -searchRad; dx <= searchRad; dx += 2) {
        let sad = 0;
        for (let oy = -halfBox; oy <= halfBox; oy += 3) {
          for (let ox = -halfBox; ox <= halfBox; ox += 3) {
            const sx0 = Math.max(0, Math.min(prev.width - 1, px + ox));
            const sy0 = Math.max(0, Math.min(prev.height - 1, py + oy));
            const sx1 = Math.max(0, Math.min(curr.width - 1, px + ox + dx));
            const sy1 = Math.max(0, Math.min(curr.height - 1, py + oy + dy));
            sad += Math.abs(prev.luma[sy0 * prev.width + sx0] - curr.luma[sy1 * curr.width + sx1]);
          }
        }
        if (sad < bestSad) { bestSad = sad; bestDx = dx; bestDy = dy; }
      }
    }
    const normDx = (bestDx / Math.max(1, curr.width)) * 2;
    const normDy = (bestDy / Math.max(1, curr.height)) * 2;
    curX = Math.max(-1, Math.min(1, curX + normDx));
    curY = Math.max(-1, Math.min(1, curY + normDy));
    samples.push({ u: f / Math.max(1, frames.length - 1), cxNorm: curX, cyNorm: curY, dx: normDx, dy: normDy });
  }
  return samples;
}

export function trackedSamplesToKeyframes(samples: readonly TrackedAnchorSample[]): {
  readonly xKeys: Keyframe[];
  readonly yKeys: Keyframe[];
} {
  return {
    xKeys: samples.map((s) => ({ at: s.u, value: Number((s.cxNorm * 0.5).toFixed(4)), ease: 'linear' })),
    yKeys: samples.map((s) => ({ at: s.u, value: Number((s.cyNorm * 0.5).toFixed(4)), ease: 'linear' })),
  };
}
