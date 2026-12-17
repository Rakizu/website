// SPDX-License-Identifier: MIT

import { asTick, ticksPerFrame, type FrameRate, type Tick, type TickLen } from '../core/ticks';
import { computeClockAdvance, nextShuttleStep, RestingWatchdog } from './clock-math';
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

export class ExcatPlaybackClock {
  private readonly restingDelayMs: number;
  private readonly now: () => number;
  private readonly customClock: boolean;
  private readonly audioTimeSecProvider?: () => number | null;
  private frameBudgetMs: number;
  readonly transient: ExcatTransientStore;
  private readonly listeners = new Set<() => void>();
  private playing = false;
  private scrubbing = false;
  private lastEmittedResting = true;
  private readonly watchdog = new RestingWatchdog();
  private playhead: Tick = asTick(0);
  private shuttleRate = 1;
  private lastTickMs: number;
  private pausedSinceMs: number;
  private audioAnchorSec: number | null = null;
  private playheadAnchor: Tick = asTick(0);
  private droppedFrames = 0;

  constructor(opts?: PlaybackClockOpts) {
    this.restingDelayMs = Math.max(0, opts?.restingDelayMs ?? 180);
    this.customClock = Boolean(opts?.now);
    this.now = opts?.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
    this.audioTimeSecProvider = opts?.audioTimeSecProvider;
    this.frameBudgetMs = Math.max(4, opts?.frameBudgetMs ?? 16.6);
    this.transient = opts?.transientStore ?? new ExcatTransientStore();
    this.lastTickMs = this.now();
    this.pausedSinceMs = this.lastTickMs;
  }

  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };

  private armRestingTimer(): void {
    this.watchdog.clear();
    if (this.playing || this.scrubbing || this.customClock || this.lastEmittedResting) return;
    this.watchdog.arm(this.restingDelayMs, () => { this.flushRestingIfDue(); });
  }

  private emit(): void {
    this.lastEmittedResting = !this.playing && !this.scrubbing && this.now() - this.pausedSinceMs >= this.restingDelayMs;
    for (const fn of this.listeners) fn();
  }

  flushRestingIfDue(): boolean {
    if (this.playing || this.scrubbing || this.lastEmittedResting || this.now() - this.pausedSinceMs < this.restingDelayMs) return false;
    this.emit();
    return true;
  }

  get isScrubbing(): boolean { return this.scrubbing; }
  getSnapshot(): PlaybackSnapshot { return { playing: this.playing, playhead: this.playhead, shuttleRate: this.shuttleRate, resting: !this.playing && !this.scrubbing && this.now() - this.pausedSinceMs >= this.restingDelayMs }; }
  getPlayheadNow(): Tick { return this.transient.getPlayhead(); }
  setFrameBudgetMs(ms: number): void { this.frameBudgetMs = Math.max(4, Number.isFinite(ms) ? ms : 16.6); }
  getDroppedFrameCount(): number { return this.droppedFrames; }

  play(): void {
    if (this.shuttleRate === 0) this.shuttleRate = 1;
    this.scrubbing = false; this.watchdog.clear(); this.playing = true; this.lastTickMs = this.now();
    this.audioAnchorSec = this.audioTimeSecProvider?.() ?? null; this.playheadAnchor = this.playhead;
    this.emit();
  }

  reanchorAudio(audioSec: number | null): void {
    if (!this.playing || audioSec === null) return;
    this.audioAnchorSec = audioSec;
    this.playheadAnchor = this.playhead;
  }

  pause(): void {
    this.playing = false; this.audioAnchorSec = null; this.pausedSinceMs = this.now();
    this.emit(); this.armRestingTimer();
  }

  toggle(): void { if (this.playing) this.pause(); else this.play(); }

  seek(at: Tick, transientOnly = false): void {
    const next = asTick(Math.max(0, Math.round(at)));
    this.playhead = next; this.transient.enqueueScrub(next); this.lastTickMs = this.now();
    this.audioAnchorSec = this.playing ? (this.audioTimeSecProvider?.() ?? null) : null;
    this.playheadAnchor = next;
    if (!this.playing) { this.pausedSinceMs = this.lastTickMs; if (!transientOnly) this.emit(); this.armRestingTimer(); }
    else if (!transientOnly) this.emit();
  }

  beginScrub(at: Tick): void {
    this.watchdog.clear();
    if (this.playing) { this.playing = false; this.audioAnchorSec = null; }
    this.scrubbing = true;
    const next = asTick(Math.max(0, Math.round(at)));
    this.playhead = next; this.playheadAnchor = next; this.pausedSinceMs = this.now();
    this.transient.enqueueScrub(next); this.emit();
  }

  scrubTo(at: Tick): void {
    const next = asTick(Math.max(0, Math.round(at)));
    this.playhead = next; this.playheadAnchor = next; this.pausedSinceMs = this.now();
    this.transient.enqueueScrub(next);
  }

  endScrub(at?: Tick): void {
    if (at !== undefined) { const n = asTick(Math.max(0, Math.round(at))); this.playhead = n; this.playheadAnchor = n; this.transient.setPlayhead(n); }
    this.scrubbing = false; this.pausedSinceMs = this.now();
    this.emit(); this.armRestingTimer();
  }

  stepFrame(deltaFrames: number, rate: FrameRate): void {
    this.playing = false; this.scrubbing = false; this.audioAnchorSec = null;
    const next = asTick(Math.max(0, this.playhead + deltaFrames * ticksPerFrame(rate)));
    this.playhead = next; this.playheadAnchor = next; this.transient.setPlayhead(next); this.pausedSinceMs = this.now();
    this.emit(); this.armRestingTimer();
  }

  shuttle(dir: -1 | 0 | 1): void {
    if (dir === 0) { this.shuttleRate = 1; this.pause(); return; }
    this.shuttleRate = nextShuttleStep(this.shuttleRate, this.playing, dir);
    this.playing = this.shuttleRate !== 0; this.scrubbing = false; this.lastTickMs = this.now();
    this.playheadAnchor = this.playhead;
    this.audioAnchorSec = this.playing ? (this.audioTimeSecProvider?.() ?? null) : null;
    if (this.playing) this.watchdog.clear(); else this.pausedSinceMs = this.lastTickMs;
    this.emit();
    if (!this.playing) this.armRestingTimer();
  }

  advance(maxDuration: TickLen, emitReact = true): PlaybackSnapshot {
    const tNow = this.now();
    const dtMs = Math.max(0, tNow - this.lastTickMs);
    this.lastTickMs = tNow;

    if (this.playing && dtMs > 0) {
      if (dtMs > this.frameBudgetMs * 1.5) this.droppedFrames += 1;
      const step = computeClockAdvance({
        dtMs, maxDtMs: this.customClock ? undefined : 250, shuttleRate: this.shuttleRate, audioSec: this.audioTimeSecProvider?.() ?? null,
        audioAnchorSec: this.audioAnchorSec, playhead: this.playhead, playheadAnchor: this.playheadAnchor, maxDuration,
      });
      this.audioAnchorSec = step.audioAnchorSec;
      this.playheadAnchor = step.playheadAnchor;
      if (step.rawNext >= maxDuration || step.rawNext <= 0) {
        this.playhead = asTick(step.rawNext >= maxDuration ? maxDuration : 0);
        this.playing = false; this.audioAnchorSec = null; this.pausedSinceMs = tNow; emitReact = true;
      } else {
        this.playhead = asTick(step.rawNext);
      }
      this.transient.setPlayhead(this.playhead);
      if (emitReact) this.emit();
      if (!this.playing) this.armRestingTimer();
    } else if (!this.playing) {
      this.flushRestingIfDue();
    }
    return this.getSnapshot();
  }

  dispose(): void { this.watchdog.clear(); this.listeners.clear(); }
}
