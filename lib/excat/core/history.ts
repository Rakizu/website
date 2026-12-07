// SPDX-License-Identifier: MIT

import type { ExcatDocument } from './types';

interface HistoryEntry {
  readonly doc: ExcatDocument;
  readonly coalesceKey?: string;
  readonly atMs: number;
}

export class ExcatHistory {
  private readonly max: number;
  private readonly coalesceMs: number;
  private readonly now: () => number;
  private past: HistoryEntry[] = [];
  private future: ExcatDocument[] = [];
  private currentEntry: HistoryEntry;

  constructor(
    initial: ExcatDocument,
    opts?: { readonly max?: number; readonly coalesceMs?: number; readonly now?: () => number }
  ) {
    this.max = Math.max(1, opts?.max ?? 80);
    this.coalesceMs = Math.max(0, opts?.coalesceMs ?? 350);
    this.now = opts?.now ?? (() => Date.now());
    this.currentEntry = { doc: initial, atMs: this.now() };
  }

  get current(): ExcatDocument {
    return this.currentEntry.doc;
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  push(doc: ExcatDocument, coalesceKey?: string): void {
    const t = this.now();
    const canCoalesce =
      Boolean(coalesceKey) &&
      this.past.length > 0 &&
      this.currentEntry.coalesceKey === coalesceKey &&
      t - this.currentEntry.atMs <= this.coalesceMs;

    if (!canCoalesce) {
      this.past.push(this.currentEntry);
      if (this.past.length > this.max) {
        this.past = this.past.slice(this.past.length - this.max);
      }
    }

    this.currentEntry = { doc, coalesceKey, atMs: t };
    this.future = [];
  }

  undo(): ExcatDocument | null {
    const prev = this.past.pop();
    if (!prev) return null;
    this.future.push(this.currentEntry.doc);
    this.currentEntry = { ...prev, coalesceKey: undefined };
    return this.currentEntry.doc;
  }

  redo(): ExcatDocument | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(this.currentEntry);
    this.currentEntry = { doc: next, atMs: this.now() };
    return this.currentEntry.doc;
  }
}
