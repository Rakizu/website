// SPDX-License-Identifier: MIT
'use client';

import type { Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument } from '@/lib/excat/core/types';
import type { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import type { LiveVideoPool } from '@/lib/excat/media/live-video-pool';
import type { ExcatPlaybackClock } from '@/lib/excat/media/playback-clock';
import { recoverGovernorOnRest as recoverDeviceGovernor } from '@/lib/excat/core/device-tier';
import { prewarmActiveVideoLayers, type RenderTelemetryReporter } from './transport-adaptive';
import { prewarmUpcomingTimelineWindow } from './transport-lookahead';

/** Hysteresis controller allowing autoDownstep to step down under sustained load and recover cleanly on rest. */
export class AutoDownstepController {
  private downstep = 0;
  private lastLongTaskMs = -10_000;
  private healthyWindows = 0;

  get level(): number { return this.downstep; }

  stepDown(nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()): boolean {
    this.lastLongTaskMs = nowMs;
    this.healthyWindows = 0;
    const next = Math.min(2, this.downstep + 1);
    if (next === this.downstep) return false;
    this.downstep = next;
    return true;
  }

  recordHealthyWindow(avgRenderMs: number, nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()): boolean {
    if (this.downstep === 0) { this.healthyWindows = 0; return false; }
    if (avgRenderMs >= 8 || nowMs - this.lastLongTaskMs < 5000) {
      this.healthyWindows = 0;
      return false;
    }
    this.healthyWindows += 1;
    if (this.healthyWindows >= 5) {
      this.downstep -= 1;
      this.healthyWindows = 0;
      return true;
    }
    return false;
  }

  recoverOnRest(nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()): boolean {
    if (this.downstep === 0 || nowMs - this.lastLongTaskMs < 3000) return false;
    this.downstep = 0;
    this.healthyWindows = 0;
    return true;
  }

  reset(): void {
    this.downstep = 0;
    this.healthyWindows = 0;
  }
}

export function prewarmSeekTargetAndLookahead(
  doc: ExcatDocument,
  at: Tick,
  pool: MediaFramePool,
  liveVideos: LiveVideoPool,
  preferProxy = true
): void {
  prewarmActiveVideoLayers(doc, at, pool, liveVideos, preferProxy);
  prewarmUpcomingTimelineWindow(doc, at, pool, liveVideos, preferProxy);
}

export function collectActiveSequenceClipIds(doc: ExcatDocument): Set<string> {
  const seq = doc.sequences[doc.activeSequenceId];
  return new Set(seq ? Object.keys(seq.clips) : []);
}

export function collectActiveMediaIds(doc: ExcatDocument): Set<string> {
  return new Set(Object.keys(doc.media));
}

export function bindTransportLifecycleGuards(params: {
  readonly clock: ExcatPlaybackClock;
  readonly liveVideos: LiveVideoPool;
  readonly telemetry: RenderTelemetryReporter;
  readonly downstep: AutoDownstepController;
  readonly onWakeRender: (at: Tick) => void;
}): () => void {
  if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return () => {};
  const onVis = () => {
    if (document.hidden) {
      if (params.clock.getSnapshot().playing) params.clock.pause();
      return;
    }
    params.telemetry.reset();
    params.liveVideos.rearmEvictedDecoders();
    params.downstep.recoverOnRest();
    recoverDeviceGovernor();
    params.onWakeRender(params.clock.getPlayheadNow());
  };
  document.addEventListener('visibilitychange', onVis);
  return () => document.removeEventListener('visibilitychange', onVis);
}
