// SPDX-License-Identifier: MIT

import type { Transform2D } from './types';

export type ViewportMode = 'desktop' | 'tablet-landscape' | 'tablet-portrait';
export type ViewportOverride = 'auto' | 'tablet' | 'desktop';

export interface TouchPoint2D {
  readonly x: number;
  readonly y: number;
}

export function classifyViewportMode(
  width: number,
  height: number,
  isCoarsePointer: boolean,
  override: ViewportOverride = 'auto'
): ViewportMode {
  if (override === 'desktop') return 'desktop';
  if (override === 'tablet') return width >= height ? 'tablet-landscape' : 'tablet-portrait';
  if (width >= 1280 && !isCoarsePointer) return 'desktop';
  return width >= height && width >= 900 ? 'tablet-landscape' : 'tablet-portrait';
}

export function computePinchZoomTimeline(
  startPxPerSec: number,
  startScrollLeft: number,
  startDist: number,
  curDist: number,
  midLocalX: number,
  minPx = 16,
  maxPx = 240
): { readonly nextPxPerSec: number; readonly nextScrollLeft: number } {
  const safeStartPx = Math.max(minPx, Math.min(maxPx, Number.isFinite(startPxPerSec) ? startPxPerSec : 64));
  const safeStartDist = Math.max(8, startDist);
  const ratio = Math.max(0.25, Math.min(4, curDist / safeStartDist));
  const nextPxPerSec = Math.max(minPx, Math.min(maxPx, Math.round(safeStartPx * ratio)));
  const anchorSec = Math.max(0, startScrollLeft + midLocalX) / safeStartPx;
  const nextScrollLeft = Math.max(0, Math.round(anchorSec * nextPxPerSec - midLocalX));
  return { nextPxPerSec, nextScrollLeft };
}

function normalizeDeg(deg: number): number {
  const wrapped = ((deg + 180) % 360 + 360) % 360 - 180;
  return wrapped === -180 ? 180 : wrapped;
}

/** Computes simultaneous scale, magnetic-snapped rotation, and center-snapped pan for 2-finger monitor gesture. */
export function computeTwoFingerTransform(
  orig: Transform2D,
  p1Start: TouchPoint2D,
  p2Start: TouchPoint2D,
  p1Cur: TouchPoint2D,
  p2Cur: TouchPoint2D,
  boxSize: { readonly width: number; readonly height: number }
): {
  readonly patch: { readonly scale: number; readonly rotation: number; readonly x: number; readonly y: number };
  readonly snappedAngle: boolean;
  readonly snappedX: boolean;
  readonly snappedY: boolean;
} {
  const startDist = Math.max(12, Math.hypot(p2Start.x - p1Start.x, p2Start.y - p1Start.y));
  const curDist = Math.max(4, Math.hypot(p2Cur.x - p1Cur.x, p2Cur.y - p1Cur.y));
  const scale = Number(Math.max(0.1, Math.min(4, orig.scale * (curDist / startDist))).toFixed(3));

  const aStart = Math.atan2(p2Start.y - p1Start.y, p2Start.x - p1Start.x);
  const aCur = Math.atan2(p2Cur.y - p1Cur.y, p2Cur.x - p1Cur.x);
  const rawDeg = normalizeDeg(orig.rotation + ((aCur - aStart) * 180) / Math.PI);
  let rotation = Math.round(rawDeg);
  let snappedAngle = false;
  for (const snapTarget of [-180, -90, 0, 90, 180]) {
    if (Math.abs(rawDeg - snapTarget) <= 4) {
      rotation = snapTarget === -180 ? 180 : snapTarget;
      snappedAngle = true;
      break;
    }
  }

  const mStartX = (p1Start.x + p2Start.x) * 0.5;
  const mStartY = (p1Start.y + p2Start.y) * 0.5;
  const mCurX = (p1Cur.x + p2Cur.x) * 0.5;
  const mCurY = (p1Cur.y + p2Cur.y) * 0.5;
  const bw = Math.max(1, boxSize.width);
  const bh = Math.max(1, boxSize.height);
  let nx = orig.x + (mCurX - mStartX) / bw;
  let ny = orig.y + (mCurY - mStartY) / bh;
  const snappedX = Math.abs(nx) < 0.015;
  const snappedY = Math.abs(ny) < 0.015;
  if (snappedX) nx = 0;
  if (snappedY) ny = 0;

  return {
    patch: { scale, rotation, x: Number(nx.toFixed(3)), y: Number(ny.toFixed(3)) },
    snappedAngle,
    snappedX,
    snappedY,
  };
}
