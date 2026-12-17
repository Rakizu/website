// SPDX-License-Identifier: MIT
'use client';

import type { CoreExecutionProfile } from '@/lib/excat/host/core-topology';
import { ticksToFrame, type FrameRate, type Tick } from '@/lib/excat/core/ticks';

/** VSync-aligned cadence pacer preventing 3:2 pulldown judder and unstable swapchain resizes. */
export class ExcatFramePacer {
  private lastDrawMs = 0;
  private lastFrameIndex = -1;
  private warmingHoldCount = 0;
  private stableW = 0;
  private stableH = 0;

  reset(): void {
    this.lastDrawMs = 0;
    this.lastFrameIndex = -1;
    this.warmingHoldCount = 0;
  }

  shouldRenderTick(
    nowMs: number,
    playhead: Tick,
    rate: FrameRate,
    profile: CoreExecutionProfile,
    playing: boolean
  ): boolean {
    if (!playing) return true;
    const minIntervalMs = 1000 / Math.max(30, profile.targetFps);
    const vsyncTolMs = profile.targetFps <= 30 ? 4.5 : 1.5;
    if (this.lastDrawMs > 0 && nowMs - this.lastDrawMs + vsyncTolMs < minIntervalMs) {
      return false;
    }
    const fIdx = ticksToFrame(playhead, rate);
    if (profile.targetFps > 30 && fIdx === this.lastFrameIndex && profile.targetFps <= 60) {
      return false;
    }
    return true;
  }

  markDrawn(tickStartMs: number, playhead: Tick, rate: FrameRate): void {
    this.lastDrawMs = tickStartMs;
    this.lastFrameIndex = ticksToFrame(playhead, rate);
    this.warmingHoldCount = 0;
  }

  shouldHoldWarmingFrame(maxHold = 36): boolean {
    if (this.warmingHoldCount < maxHold) {
      this.warmingHoldCount += 1;
      return true;
    }
    return false;
  }

  /** Keeps canvas backing store stable across Play <-> Pause unless sequence resolution changed. */
  ensureStableCanvasSize(canvas: HTMLCanvasElement, seqWidth: number, seqHeight: number): void {
    const w = Math.max(2, Math.round(seqWidth));
    const h = Math.max(2, Math.round(seqHeight));
    if (this.stableW !== w || this.stableH !== h || canvas.width !== w || canvas.height !== h) {
      this.stableW = w;
      this.stableH = h;
      canvas.width = w;
      canvas.height = h;
    }
  }
}
