// SPDX-License-Identifier: MIT

import { asTick, rescale, ticksPerFrame, TICKS_PER_SECOND, type FrameRate, type Tick, type TickLen } from '../core/ticks';
import { ExcatTransientStore } from './transient-store';

export interface PlaybackSnapshot {
  readonly playing: boolean;
  readonly playhead: Tick;
  readonly shuttleRate: number;
  readonly resting: boolean;
}

export interface PlaybackClockOpts {
  readonly restingDelayMs?: number;
  readonly now?: () => number;
  readonly audioTimeSecProvider?: () => number | null;
  readonly frameBudgetMs?: number;
  readonly transientStore?: ExcatTransientStore;
}

const SHUTTLE_STEPS = [-4, -2, -1, 0, 1, 2, 4] as const;

export class ExcatPlaybackClock {
  private readonly restingDelayMs: number;
  private readonly now: () => number;
  private readonly audioTimeSecProvider?: () => number | null;
  private frameBudgetMs: number;
  readonly transient: ExcatTransientStore;
  private readonly listeners = new Set<() => void>();
  private playing = false;
  private playhead: Tick = asTick(0);
  private shuttleRate = 1;
  private lastTickMs: number;
  private pausedSinceMs: number;
  private audioAnchorSec: number | null = null;
  private playheadAnchor: Tick = asTick(0);
  private droppedFrames = 0;

  constructor(opts?: PlaybackClockOpts) {
    this.restingDelayMs = Math.max(0, opts?.restingDelayMs ?? 180);
    this.now = opts?.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
    this.audioTimeSecProvider = opts?.audioTimeSecProvider;
    this.frameBudgetMs = Math.max(4, opts?.frameBudgetMs ?? 16.6);
    this.transient = opts?.transientStore ?? new ExcatTransientStore();
    this.lastTickMs = this.now();
    this.pausedSinceMs = this.lastTickMs;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  getSnapshot(): PlaybackSnapshot {
    const resting = !this.playing && this.now() - this.pausedSinceMs >= this.restingDelayMs;
    return { playing: this.playing, playhead: this.playhead, shuttleRate: this.shuttleRate, resting };
  }

  getPlayheadNow(): Tick {
    return this.transient.getPlayhead();
  }

  setFrameBudgetMs(ms: number): void {
    this.frameBudgetMs = Math.max(4, Number.isFinite(ms) ? ms : 16.6);
  }

  getDroppedFrameCount(): number {
    return this.droppedFrames;
  }

  play(): void {
    if (this.shuttleRate === 0) this.shuttleRate = 1;
    this.playing = true;
    this.lastTickMs = this.now();
    this.audioAnchorSec = this.audioTimeSecProvider?.() ?? null;
    this.playheadAnchor = this.playhead;
    this.emit();
  }

  pause(): void {
    this.playing = false;
    this.audioAnchorSec = null;
    this.pausedSinceMs = this.now();
    this.emit();
  }

  toggle(): void {
    if (this.playing) this.pause();
    else this.play();
  }

  seek(at: Tick, transientOnly = false): void {
    const next = asTick(Math.max(0, at));
    this.playhead = next;
    this.transient.enqueueScrub(next);
    this.lastTickMs = this.now();
    this.audioAnchorSec = this.playing ? (this.audioTimeSecProvider?.() ?? null) : null;
    this.playheadAnchor = next;
    if (!this.playing) this.pausedSinceMs = this.lastTickMs;
    if (!transientOnly) this.emit();
  }

  stepFrame(deltaFrames: number, rate: FrameRate): void {
    this.playing = false;
    this.audioAnchorSec = null;
    const fTicks = ticksPerFrame(rate);
    const next = asTick(Math.max(0, this.playhead + deltaFrames * fTicks));
    this.playhead = next;
    this.transient.setPlayhead(next);
    this.pausedSinceMs = this.now();
    this.emit();
  }

  shuttle(dir: -1 | 0 | 1): void {
    if (dir === 0) {
      this.shuttleRate = 1;
      this.pause();
      return;
    }
    const cur = this.playing ? this.shuttleRate : 0;
    const curIdx = SHUTTLE_STEPS.indexOf(cur as (typeof SHUTTLE_STEPS)[number]);
    const baseIdx = curIdx >= 0 ? curIdx : SHUTTLE_STEPS.indexOf(0);
    const nextIdx = Math.max(0, Math.min(SHUTTLE_STEPS.length - 1, baseIdx + dir));
    this.shuttleRate = SHUTTLE_STEPS[nextIdx];
    this.playing = this.shuttleRate !== 0;
    this.lastTickMs = this.now();
    if (!this.playing) this.pausedSinceMs = this.lastTickMs;
    this.emit();
  }

  advance(maxDuration: TickLen, emitReact = true): PlaybackSnapshot {
    const tNow = this.now();
    const dtMs = Math.max(0, tNow - this.lastTickMs);
    this.lastTickMs = tNow;

    if (this.playing && dtMs > 0) {
      if (dtMs > this.frameBudgetMs * 1.5) this.droppedFrames += 1;
      const audioSec = this.audioTimeSecProvider?.() ?? null;
      const rateScaled = Math.round(this.shuttleRate * 100);
      let rawNext: number;
      if (audioSec !== null && this.audioAnchorSec !== null && audioSec >= this.audioAnchorSec) {
        const elapsedUs = Math.max(0, Math.round((audioSec - this.audioAnchorSec) * 1_000_000));
        rawNext = this.playheadAnchor + rescale(elapsedUs * rateScaled, TICKS_PER_SECOND, 100_000_000);
      } else {
        const dtUs = Math.max(0, Math.round(dtMs * 1000));
        rawNext = this.playhead + rescale(dtUs * rateScaled, TICKS_PER_SECOND, 100_000_000);
        if (audioSec !== null) {
          this.audioAnchorSec = audioSec;
          this.playheadAnchor = asTick(Math.max(0, Math.min(maxDuration, rawNext)));
        } else {
          this.audioAnchorSec = null;
        }
      }
      if (rawNext >= maxDuration) {
        this.playhead = asTick(maxDuration);
        this.playing = false;
        this.pausedSinceMs = tNow;
        emitReact = true;
      } else if (rawNext <= 0) {
        this.playhead = asTick(0);
        this.playing = false;
        this.pausedSinceMs = tNow;
        emitReact = true;
      } else {
        this.playhead = asTick(rawNext);
      }
      this.transient.setPlayhead(this.playhead);
      if (emitReact) this.emit();
    }
    return this.getSnapshot();
  }
}
