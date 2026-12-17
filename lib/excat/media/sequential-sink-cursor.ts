// SPDX-License-Identifier: MIT

import type { CanvasSink, WrappedCanvas } from 'mediabunny';

interface CursorState {
  readonly iterator: AsyncGenerator<WrappedCanvas, void, unknown>;
  lastTs: number;
  current: WrappedCanvas | null;
}

export class SequentialCanvasCursor {
  private readonly cursors = new Map<string, CursorState>();

  private closeState(state: CursorState): void {
    void state.iterator.return().catch(() => undefined);
  }

  async nextFrame(readerKey: string, sink: CanvasSink, targetSec: number): Promise<WrappedCanvas | null> {
    const t = Math.max(0, targetSec);
    let state = this.cursors.get(readerKey);

    if (state && (t < state.lastTs - 0.005 || t - state.lastTs > 0.12)) {
      this.closeState(state);
      this.cursors.delete(readerKey);
      state = undefined;
    }

    if (!state) {
      const iterator = sink.canvases(t);
      const first = await iterator.next().catch(() => ({ done: true as const, value: undefined }));
      if (first.done || !first.value) return null;
      state = { iterator, lastTs: first.value.timestamp, current: first.value };
      this.cursors.set(readerKey, state);
      return first.value;
    }

    let steps = 0;
    while (state.current && state.current.timestamp + Math.max(0.016, state.current.duration) < t && steps < 4) {
      const next = await state.iterator.next().catch(() => ({ done: true as const, value: undefined }));
      if (next.done || !next.value) {
        this.closeState(state);
        this.cursors.delete(readerKey);
        return state.current;
      }
      state.current = next.value;
      state.lastTs = next.value.timestamp;
      steps += 1;
    }
    // Drop stale backlog frames on heavy 60fps fallback sources by jumping straight to t.
    if (state.current && t - state.current.timestamp > 0.085) {
      this.closeState(state);
      this.cursors.delete(readerKey);
      const iterator = sink.canvases(t);
      const jumped = await iterator.next().catch(() => ({ done: true as const, value: undefined }));
      if (jumped.done || !jumped.value) return state.current;
      this.cursors.set(readerKey, { iterator, lastTs: jumped.value.timestamp, current: jumped.value });
      return jumped.value;
    }
    return state.current;
  }

  resetKey(readerKey: string): void {
    const state = this.cursors.get(readerKey);
    if (!state) return;
    this.closeState(state);
    this.cursors.delete(readerKey);
  }

  disposeAll(): void {
    for (const state of this.cursors.values()) this.closeState(state);
    this.cursors.clear();
  }
}
