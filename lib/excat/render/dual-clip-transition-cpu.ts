// SPDX-License-Identifier: MIT

import { getTierBudget } from '../core/device-tier';
import { resolveAliasedEffect } from '../effects/effect-registry';
import { evalDualClipPixel } from './dual-clip-pixel-eval';
import type { FramePlan, PlannedLayer } from './frame-planner';
import { acquirePooledSurface } from './surface-pool';

export interface ActiveSeamTransition {
  readonly effectId: string;
  readonly progress: number;
  readonly clipAId: string;
  readonly clipBId: string;
  readonly params: Readonly<Record<string, number | string | boolean>>;
}

export function renderDualClipTransitionRgba(
  bufA: Uint8ClampedArray,
  bufB: Uint8ClampedArray,
  out: Uint8ClampedArray,
  w: number,
  h: number,
  transitionId: string,
  pRaw: number,
  params: Readonly<Record<string, number | string | boolean>> = {}
): void {
  const eff = resolveAliasedEffect({ instanceId: 'tr', effectId: transitionId, category: 'transition', params });
  const rId = eff.effectId;
  const rParams = eff.params === params ? params : { ...eff.params, ...params };
  const p = Math.max(0, Math.min(1, Number.isFinite(pRaw) ? pRaw : 0));
  if (p <= 0.0005) { out.set(bufA); return; }
  if (p >= 0.9995) { out.set(bufB); return; }
  const wm1 = Math.max(1, w - 1), hm1 = Math.max(1, h - 1);
  for (let y = 0; y < h; y += 1) {
    const v = y / hm1;
    for (let x = 0; x < w; x += 1) {
      const u = x / wm1;
      const [r, g, b] = evalDualClipPixel(bufA, bufB, w, h, u, v, rId, p, rParams);
      const o = (y * w + x) * 4;
      out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255;
    }
  }
}

export function renderDualClipSeamOnCanvas2D(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  plan: FramePlan,
  seam: ActiveSeamTransition,
  layerA: PlannedLayer,
  layerB: PlannedLayer,
  drawLayer: (c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, l: PlannedLayer) => void
): boolean {
  const surfA = acquirePooledSurface(plan.width, plan.height, `trA_${seam.clipAId}`);
  const surfB = acquirePooledSurface(plan.width, plan.height, `trB_${seam.clipBId}`);
  const surfOut = acquirePooledSurface(plan.width, plan.height, 'trOut');
  const ctxA = surfA?.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  const ctxB = surfB?.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  const ctxOut = surfOut?.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!surfA || !surfB || !surfOut || !ctxA || !ctxB || !ctxOut) return false;
  if (getTierBudget().tier === 'low') {
    ctxA.imageSmoothingQuality = 'low';
    ctxB.imageSmoothingQuality = 'low';
    ctxOut.imageSmoothingQuality = 'low';
    ctx.imageSmoothingQuality = 'low';
  }

  const stripMotion = (l: PlannedLayer): PlannedLayer => ({
    ...l, wipeLeft: 0, dipAmount: 0, dipColor: null,
    transform: { ...l.transform, opacity: 1, x: 0, y: 0, rotation: 0 },
  });
  ctxA.clearRect(0, 0, plan.width, plan.height);
  ctxB.clearRect(0, 0, plan.width, plan.height);
  drawLayer(ctxA, stripMotion(layerA));
  drawLayer(ctxB, stripMotion(layerB));

  const imgA = ctxA.getImageData(0, 0, plan.width, plan.height);
  const imgB = ctxB.getImageData(0, 0, plan.width, plan.height);
  const imgOut = ctxOut.createImageData(plan.width, plan.height);
  renderDualClipTransitionRgba(imgA.data, imgB.data, imgOut.data, plan.width, plan.height, seam.effectId, seam.progress, seam.params);
  ctxOut.putImageData(imgOut, 0, 0);
  ctx.drawImage(surfOut, 0, 0);
  return true;
}
