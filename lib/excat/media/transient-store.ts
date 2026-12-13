// SPDX-License-Identifier: MIT

import { asTick, type Tick } from '../core/ticks';

export type TransientPlayheadListener = (playhead: Tick) => void;

/** Zero-React mutable store for 60Hz playhead, scrubbing, drag offsets & slider overrides. */
export class ExcatTransientStore {
  private readonly sabView: Float64Array | null;
  private playhead: Tick = asTick(0);
  private pendingScrubTarget: Tick | null = null;
  private activeDragClipId: string | null = null;
  private activeDragDelta: Tick = asTick(0);
  private readonly playheadListeners = new Set<TransientPlayheadListener>();

  constructor() {
    const crossIso = Boolean((globalThis as Record<string, unknown>).crossOriginIsolated);
    if (crossIso && typeof SharedArrayBuffer !== 'undefined') {
      this.sabView = new Float64Array(new SharedArrayBuffer(16));
    } else {
      this.sabView = null;
    }
  }

  get usingSharedBuffer(): boolean {
    return this.sabView !== null;
  }

  getPlayhead(): Tick {
    if (this.sabView) return asTick(this.sabView[0]);
    return this.playhead;
  }

  setPlayhead(at: Tick): void {
    const clamped = asTick(Math.max(0, Math.round(at)));
    this.playhead = clamped;
    if (this.sabView) this.sabView[0] = clamped;
    for (const fn of this.playheadListeners) fn(clamped);
  }

  enqueueScrub(target: Tick): void {
    const clamped = asTick(Math.max(0, Math.round(target)));
    this.pendingScrubTarget = clamped;
    this.setPlayhead(clamped);
  }

  consumePendingScrub(): Tick | null {
    const next = this.pendingScrubTarget;
    this.pendingScrubTarget = null;
    return next;
  }

  setDragPreview(clipId: string | null, deltaTicks: Tick): void {
    this.activeDragClipId = clipId;
    this.activeDragDelta = deltaTicks;
    if (this.sabView) this.sabView[1] = deltaTicks;
  }

  getDragPreview(): { readonly clipId: string | null; readonly deltaTicks: Tick } {
    return { clipId: this.activeDragClipId, deltaTicks: this.activeDragDelta };
  }

  subscribePlayhead(listener: TransientPlayheadListener): () => void {
    this.playheadListeners.add(listener);
    return () => {
      this.playheadListeners.delete(listener);
    };
  }
}
