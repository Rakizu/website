// SPDX-License-Identifier: MIT

import { asTick, rescale, ticksPerFrame, TICKS_PER_SECOND, type FrameRate, type Tick, type TickLen } from '../core/ticks';

export interface PlaybackSnapshot {
  readonly playing: boolean;
  readonly playhead: Tick;
  readonly shuttleRate: number;
  readonly resting: boolean;
}

const SHUTTLE_STEPS = [-4, -2, -1, 0, 1, 2, 4] as const;

export class ExcatPlaybackClock {
  private readonly restingDelayMs: number;
  private readonly now: () => number;
  private readonly listeners = new Set<() => void>();
  private playing = false;
  private playhead: Tick = asTick(0);
  private shuttleRate = 1;
  private lastTickMs: number;
  private pausedSinceMs: number;

  constructor(opts?: { readonly restingDelayMs?: number; readonly now?: () => number }) {
    this.restingDelayMs = Math.max(0, opts?.restingDelayMs ?? 180);
    this.now = opts?.now ?? (() => Date.now());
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

  play(): void {
    if (this.shuttleRate === 0) this.shuttleRate = 1;
    this.playing = true;
    this.lastTickMs = this.now();
    this.emit();
  }

  pause(): void {
    this.playing = false;
    this.pausedSinceMs = this.now();
    this.emit();
  }

  toggle(): void {
    if (this.playing) this.pause();
    else this.play();
  }

  seek(at: Tick): void {
    this.playhead = asTick(Math.max(0, at));
    this.lastTickMs = this.now();
    if (!this.playing) this.pausedSinceMs = this.lastTickMs;
    this.emit();
  }

  stepFrame(deltaFrames: number, rate: FrameRate): void {
    this.playing = false;
    const fTicks = ticksPerFrame(rate);
    const next = Math.max(0, this.playhead + deltaFrames * fTicks);
    this.playhead = asTick(next);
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

  advance(maxDuration: TickLen): PlaybackSnapshot {
    const tNow = this.now();
    const dtMs = Math.max(0, tNow - this.lastTickMs);
    this.lastTickMs = tNow;

    if (this.playing && dtMs > 0) {
      const rateScaled = Math.round(this.shuttleRate * 100);
      const deltaTicks = rescale(dtMs * rateScaled, TICKS_PER_SECOND, 100_000);
      const rawNext = this.playhead + deltaTicks;
      if (rawNext >= maxDuration) {
        this.playhead = asTick(maxDuration);
        this.playing = false;
        this.pausedSinceMs = tNow;
      } else if (rawNext <= 0) {
        this.playhead = asTick(0);
        this.playing = false;
        this.pausedSinceMs = tNow;
      } else {
        this.playhead = asTick(rawNext);
      }
      this.emit();
    }
    return this.getSnapshot();
  }
}
