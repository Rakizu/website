// SPDX-License-Identifier: MIT

import type { StickerMotionSpec } from '../../core/types';

export interface StickerAnimEval {
  readonly opacityMul: number;
  readonly scaleMul: number;
  readonly loopPulse: number;
}

/** Evaluates proportional In/Out animation timing so short stickers never overlap or snap. */
export function computeStickerAnimationState(clipDurSec: number, tInClipSec: number, motion?: StickerMotionSpec): StickerAnimEval {
  const safeDur = Math.max(0.05, clipDurSec);
  const t = Math.max(0, Math.min(safeDur, tInClipSec));
  if (!motion) return { opacityMul: 1, scaleMul: 1, loopPulse: 1 };

  const reqSum = motion.animInSec + motion.animOutSec;
  const scaleRatio = reqSum > safeDur && reqSum > 0 ? safeDur / reqSum : 1;
  const effIn = motion.animInSec * scaleRatio;
  const effOut = motion.animOutSec * scaleRatio;

  let opacityMul = 1;
  let scaleMul = 1;
  if (effIn > 0.001 && t < effIn) {
    const u = t / effIn;
    opacityMul = u;
    scaleMul = 0.72 + 0.28 * (1 - Math.pow(1 - u, 3));
  } else if (effOut > 0.001 && t > safeDur - effOut) {
    const u = Math.max(0, (safeDur - t) / effOut);
    opacityMul = u;
    scaleMul = 0.8 + 0.2 * u;
  }
  const loopPulse = 1 + Math.sin(t * Math.max(0.5, motion.loopSpeed) * Math.PI * 2) * 0.04;
  return { opacityMul, scaleMul, loopPulse };
}

export function normalizedPosToCanvas(posX: number, posY: number, frameW: number, frameH: number): { readonly x: number; readonly y: number } {
  const clampedX = Math.max(-1, Math.min(1, posX));
  const clampedY = Math.max(-1, Math.min(1, posY));
  return { x: frameW * (0.5 + clampedX * 0.5), y: frameH * (0.5 + clampedY * 0.5) };
}

export function renderDeterministicSpectrumBars(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  bins: Float32Array,
  w: number,
  h: number,
  accent: string
): void {
  const count = Math.max(4, bins.length);
  const gap = 3;
  const barW = Math.max(2, (w - gap * (count - 1)) / count);
  ctx.fillStyle = accent;
  for (let i = 0; i < count; i += 1) {
    const mag = Math.max(0.08, Math.min(1, bins[i] ?? 0.1));
    const bh = mag * h;
    ctx.fillRect(-w * 0.5 + i * (barW + gap), h * 0.5 - bh, barW, bh);
  }
}
