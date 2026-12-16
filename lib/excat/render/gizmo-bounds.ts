// SPDX-License-Identifier: MIT

import type { Tick } from '../core/ticks';
import type { ClipItem, CropRect, MediaAsset } from '../core/types';

export interface GizmoBounds {
  readonly leftPct: number;
  readonly topPct: number;
  readonly widthPct: number;
  readonly heightPct: number;
  readonly rotationDeg: number;
}

export type CropEdge = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';

const MIN_CROP_SPAN = 0.05;

export function isClipActiveAtPlayhead(
  clip: Pick<ClipItem, 'start' | 'length'>,
  playhead: Tick
): boolean {
  return playhead >= clip.start && playhead < clip.start + clip.length;
}

export function computeClipGizmoBounds(
  clip: ClipItem,
  canvasW: number,
  canvasH: number,
  media: Pick<MediaAsset, 'width' | 'height'> | null,
  playhead: Tick
): GizmoBounds | null {
  if (!isClipActiveAtPlayhead(clip, playhead)) return null;
  const cW = Math.max(1, canvasW);
  const cH = Math.max(1, canvasH);

  let baseWFrac: number;
  let baseHFrac: number;
  if (clip.kind === 'media') {
    const natW = Math.max(1, media?.width || cW);
    const natH = Math.max(1, media?.height || cH);
    const sw = Math.max(1, (clip.crop.right - clip.crop.left) * natW);
    const sh = Math.max(1, (clip.crop.bottom - clip.crop.top) * natH);
    const fit = Math.min(cW / sw, cH / sh);
    baseWFrac = (sw * fit) / cW;
    baseHFrac = (sh * fit) / cH;
  } else if (clip.kind === 'title' || clip.kind === 'caption') {
    baseWFrac = 0.48;
    baseHFrac = 0.2;
  } else {
    const side = Math.min(cW, cH) * 0.28;
    baseWFrac = side / cW;
    baseHFrac = side / cH;
  }

  return {
    leftPct: (0.5 + clip.transform.x) * 100,
    topPct: (0.5 + clip.transform.y) * 100,
    widthPct: Math.max(2, baseWFrac * clip.transform.scale * 100),
    heightPct: Math.max(2, baseHFrac * clip.transform.scale * 100),
    rotationDeg: clip.transform.rotation,
  };
}

export function computeRadialScale(
  origScale: number,
  startPt: { readonly x: number; readonly y: number },
  curPt: { readonly x: number; readonly y: number },
  centerPt: { readonly x: number; readonly y: number }
): number {
  const d0 = Math.max(12, Math.hypot(startPt.x - centerPt.x, startPt.y - centerPt.y));
  const d1 = Math.max(4, Math.hypot(curPt.x - centerPt.x, curPt.y - centerPt.y));
  return Number(Math.max(0.1, Math.min(4, origScale * (d1 / d0))).toFixed(3));
}

function round4(n: number): number {
  return Number(n.toFixed(4));
}

export function computeCropPatch(
  orig: CropRect,
  edge: CropEdge,
  dxCanvasPx: number,
  dyCanvasPx: number,
  boxW: number,
  boxH: number,
  rotationDeg: number
): CropRect {
  const rad = (-rotationDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const lx = (dxCanvasPx * c - dyCanvasPx * s) / Math.max(16, boxW);
  const ly = (dxCanvasPx * s + dyCanvasPx * c) / Math.max(16, boxH);

  const spanX = Math.max(MIN_CROP_SPAN, orig.right - orig.left);
  const spanY = Math.max(MIN_CROP_SPAN, orig.bottom - orig.top);
  const dCropX = lx * spanX;
  const dCropY = ly * spanY;

  let left = orig.left;
  let right = orig.right;
  let top = orig.top;
  let bottom = orig.bottom;

  if (edge.includes('w')) left = Math.max(0, Math.min(right - MIN_CROP_SPAN, orig.left + dCropX));
  if (edge.includes('e')) right = Math.min(1, Math.max(left + MIN_CROP_SPAN, orig.right + dCropX));
  if (edge.includes('n')) top = Math.max(0, Math.min(bottom - MIN_CROP_SPAN, orig.top + dCropY));
  if (edge.includes('s')) bottom = Math.min(1, Math.max(top + MIN_CROP_SPAN, orig.bottom + dCropY));

  return {
    left: round4(left),
    top: round4(top),
    right: round4(right),
    bottom: round4(bottom),
  };
}
