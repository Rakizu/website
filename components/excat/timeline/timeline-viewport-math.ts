// SPDX-License-Identifier: MIT

import { secondsToTicks, type Tick, type TickLen } from '@/lib/excat/core/ticks';
import type { ClipItem } from '@/lib/excat/core/types';

export interface TimelineViewportWindow {
  readonly offsetX: number;
  readonly canvasWidth: number;
  readonly visStartSec: number;
  readonly visEndSec: number;
}

/** Computes a bounded virtualized canvas window aligned to 128px steps so micro-scrolls avoid resize churn. */
export function computeTimelineViewportWindow(
  scrollLeft: number,
  viewportWidth: number,
  totalWidthPx: number,
  pxPerSec: number,
  bufferPx = 256
): TimelineViewportWindow {
  const pps = Math.max(1, pxPerSec);
  const vw = Math.max(320, Math.round(viewportWidth || 1280));
  const maxWin = Math.max(320, vw + bufferPx * 2);
  const total = Math.max(1, Math.round(totalWidthPx));
  if (total <= maxWin) {
    return { offsetX: 0, canvasWidth: total, visStartSec: 0, visEndSec: total / pps };
  }
  const rawLeft = Math.max(0, scrollLeft - bufferPx);
  const quantizedLeft = Math.floor(rawLeft / 128) * 128;
  const offsetX = Math.max(0, Math.min(total - maxWin, quantizedLeft));
  const canvasWidth = Math.max(1, Math.min(maxWin, total - offsetX));
  return {
    offsetX,
    canvasWidth,
    visStartSec: offsetX / pps,
    visEndSec: (offsetX + canvasWidth) / pps,
  };
}

/** Returns ruler second marks intersecting the active scroll viewport plus a 128px overscan margin. */
export function computeVisibleRulerSeconds(
  scrollLeft: number,
  viewportWidth: number,
  totalSec: number,
  pxPerSec: number
): readonly number[] {
  const pps = Math.max(1, pxPerSec);
  const vw = Math.max(320, Math.round(viewportWidth || 1280));
  const step = pps < 28 ? 2 : 1;
  const maxSec = Math.ceil(Math.max(1, totalSec));
  const rawStart = Math.max(0, Math.floor((scrollLeft - 128) / pps / step) * step);
  const endSec = Math.min(maxSec, Math.ceil((scrollLeft + vw + 128) / pps));
  const marks: number[] = [];
  for (let s = rawStart; s <= endSec; s += step) marks.push(s);
  return marks;
}

/** Converts pointer clientX over an offset virtualized timeline canvas into absolute timeline X px. */
export function offsetTimelinePointerToPx(clientX: number, rectLeft: number, offsetX: number): number {
  return Math.max(0, clientX - rectLeft + offsetX);
}

/** Hit-tests precomputed clip intervals on a single lane for click/context-menu accuracy. */
export function findHitClipAtOffset(
  clips: readonly ClipItem[],
  laneId: string,
  timelineX: number,
  pxPerSec: number,
  ticksToSecondsFn: (t: Tick | TickLen) => number
): ClipItem | null {
  for (let i = 0; i < clips.length; i += 1) {
    const c = clips[i];
    if (c.laneId !== laneId) continue;
    const left = Math.round(ticksToSecondsFn(c.start) * pxPerSec);
    const w = Math.max(24, Math.round(ticksToSecondsFn(c.length) * pxPerSec));
    if (timelineX >= left && timelineX <= left + w) return c;
  }
  return null;
}

export function clientXToTimelineTick(clientX: number, rectLeft: number, offsetX: number, pxPerSec: number): Tick {
  return secondsToTicks(offsetTimelinePointerToPx(clientX, rectLeft, offsetX) / Math.max(1, pxPerSec));
}

export function classifyTimelineCanvasHit(
  clips: readonly ClipItem[],
  visualLanes: readonly { readonly id: string }[],
  rectLeft: number,
  rectTop: number,
  offsetX: number,
  clientX: number,
  clientY: number,
  pxPerSec: number,
  ticksToSecondsFn: (t: Tick | TickLen) => number
): { readonly clip: ClipItem; readonly tick: Tick; readonly edgeKind: 'move' | 'trim-left' | 'trim-right' } | null {
  const x = offsetTimelinePointerToPx(clientX, rectLeft, offsetX);
  const lane = visualLanes[Math.floor(Math.max(0, clientY - rectTop) / 48)];
  if (!lane) return null;
  const hit = findHitClipAtOffset(clips, lane.id, x, pxPerSec, ticksToSecondsFn);
  if (!hit) return null;
  const left = Math.round(ticksToSecondsFn(hit.start) * pxPerSec);
  const w = Math.max(24, Math.round(ticksToSecondsFn(hit.length) * pxPerSec));
  const edgeKind: 'move' | 'trim-left' | 'trim-right' = w >= 28 && x <= left + 10 ? 'trim-left' : w >= 28 && x >= left + w - 10 ? 'trim-right' : 'move';
  return { clip: hit, tick: secondsToTicks(x / pxPerSec), edgeKind };
}
