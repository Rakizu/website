// SPDX-License-Identifier: MIT

import { asTick, rescale, type Tick, type TickLen } from '../core/ticks';

const SHUTTLE_STEPS = [-4, -2, -1, 0, 1, 2, 4] as const;

export function nextShuttleStep(currentRate: number, playing: boolean, dir: -1 | 1): number {
  const cur = playing ? currentRate : 0;
  const curIdx = SHUTTLE_STEPS.indexOf(cur as (typeof SHUTTLE_STEPS)[number]);
  const baseIdx = curIdx >= 0 ? curIdx : SHUTTLE_STEPS.indexOf(0);
  return SHUTTLE_STEPS[Math.max(0, Math.min(SHUTTLE_STEPS.length - 1, baseIdx + dir))];
}

export function computeClockAdvance(params: {
  readonly dtMs: number;
  readonly maxDtMs?: number;
  readonly shuttleRate: number;
  readonly audioSec: number | null;
  readonly audioAnchorSec: number | null;
  readonly playhead: Tick;
  readonly playheadAnchor: Tick;
  readonly maxDuration: TickLen;
}): { readonly rawNext: number; readonly audioAnchorSec: number | null; readonly playheadAnchor: Tick } {
  const rateScaled = Math.round(params.shuttleRate * 100);
  if (params.audioSec !== null && params.audioAnchorSec !== null && (params.shuttleRate >= 0 ? params.audioSec >= params.audioAnchorSec : true)) {
    const elapsedUs = Math.max(0, Math.round((params.audioSec - params.audioAnchorSec) * 1_000_000));
    return {
      rawNext: params.playheadAnchor + rescale(elapsedUs * rateScaled, 3528, 500),
      audioAnchorSec: params.audioAnchorSec,
      playheadAnchor: params.playheadAnchor,
    };
  }
  const boundedMs = params.maxDtMs && params.maxDtMs > 0 ? Math.min(params.maxDtMs, params.dtMs) : params.dtMs;
  const dtUs = Math.max(0, Math.round(Math.max(0, boundedMs) * 1000));
  const rawNext = params.playhead + rescale(dtUs * rateScaled, 3528, 500);
  return {
    rawNext,
    audioAnchorSec: params.audioSec,
    playheadAnchor: asTick(Math.max(0, Math.min(params.maxDuration, rawNext))),
  };
}

export class RestingWatchdog {
  private timer: ReturnType<typeof setTimeout> | null = null;

  clear(): void {
    if (this.timer !== null) { clearTimeout(this.timer); this.timer = null; }
  }

  arm(delayMs: number, onDue: () => void): void {
    this.clear();
    if (delayMs <= 0) return;
    const t = setTimeout(() => { this.timer = null; onDue(); }, delayMs + 4);
    (t as unknown as { unref?: () => void })?.unref?.();
    this.timer = t;
  }
}
