// SPDX-License-Identifier: MIT

import type { ExcatCommand } from '../core/command-types';
import { ExcatHistory } from '../core/history';
import { runBatch, runCommand, type CommandResult } from '../core/run';
import type { FrameRate, Tick, TickLen } from '../core/ticks';
import type { ClipKind, ExcatDocument, LaneKind } from '../core/types';

export interface TimelineClipSummary {
  readonly id: string;
  readonly kind: ClipKind;
  readonly start: Tick;
  readonly length: TickLen;
  readonly mediaId: string | null;
  readonly titleText?: string;
}

export interface TimelineLaneSummary {
  readonly id: string;
  readonly kind: LaneKind;
  readonly name: string;
  readonly muted: boolean;
  readonly hidden: boolean;
  readonly locked: boolean;
  readonly clips: readonly TimelineClipSummary[];
}

export interface TimelineReadResult {
  readonly sequenceId: string;
  readonly width: number;
  readonly height: number;
  readonly fps: FrameRate;
  readonly magnetic: boolean;
  readonly lanes: readonly TimelineLaneSummary[];
}

export class ExcatDispatcher {
  private readonly history: ExcatHistory;
  private readonly listeners = new Set<() => void>();

  constructor(initial: ExcatDocument) {
    this.history = new ExcatHistory(initial);
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): ExcatDocument => {
    return this.history.current;
  };

  get canUndo(): boolean {
    return this.history.canUndo;
  }

  get canRedo(): boolean {
    return this.history.canRedo;
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }

  dispatch(cmd: ExcatCommand, opts?: { readonly coalesceKey?: string }): CommandResult {
    const res = runCommand(this.history.current, cmd);
    if (res.ok) {
      this.history.push(res.doc, opts?.coalesceKey);
      this.emit();
    }
    return res;
  }

  dispatchBatch(cmds: readonly ExcatCommand[]): CommandResult {
    const res = runBatch(this.history.current, cmds);
    if (res.ok) {
      this.history.push(res.doc);
      this.emit();
    }
    return res;
  }

  undo(): ExcatDocument | null {
    const prev = this.history.undo();
    if (prev) this.emit();
    return prev;
  }

  redo(): ExcatDocument | null {
    const next = this.history.redo();
    if (next) this.emit();
    return next;
  }

  timelineRead(): TimelineReadResult {
    const doc = this.history.current;
    const seq = doc.sequences[doc.activeSequenceId];
    const allClips = Object.values(seq.clips);
    const lanes: TimelineLaneSummary[] = seq.laneOrder.map((laneId) => {
      const lane = seq.lanes[laneId];
      const clips = allClips
        .filter((c) => c.laneId === laneId)
        .sort((a, b) => a.start - b.start)
        .map((c) => ({
          id: c.id,
          kind: c.kind,
          start: c.start,
          length: c.length,
          mediaId: c.mediaId,
          ...(c.title ? { titleText: c.title.text } : {}),
        }));
      return {
        id: lane.id,
        kind: lane.kind,
        name: lane.name,
        muted: lane.muted,
        hidden: lane.hidden,
        locked: lane.locked,
        clips,
      };
    });

    return {
      sequenceId: seq.id,
      width: seq.frame.width,
      height: seq.frame.height,
      fps: seq.frame.rate,
      magnetic: seq.magnetic,
      lanes,
    };
  }

  projectGet(): ExcatDocument {
    return this.history.current;
  }
}
