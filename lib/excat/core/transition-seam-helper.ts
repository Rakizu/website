// SPDX-License-Identifier: MIT

import type { ExcatDispatcher } from '../api/dispatcher';
import { asLen, asTick, secondsToTicks, type Tick } from './ticks';
import type { ClipItem, ExcatDocument, Sequence } from './types';

export interface SmartTransitionResult {
  readonly mode: 'seam' | 'clip' | 'none';
  readonly clipId: string | null;
}

interface SeamCandidate {
  readonly clipA: ClipItem;
  readonly clipB: ClipItem;
  readonly seamTick: Tick;
  readonly dist: number;
}

function findBestVideoSeam(seq: Sequence, selectedClipId: string | null, playhead: Tick): SeamCandidate | null {
  const candidates: SeamCandidate[] = [];
  for (const laneId of seq.laneOrder) {
    const lane = seq.lanes[laneId];
    if (!lane || lane.hidden || lane.kind !== 'video') continue;
    const laneClips = Object.values(seq.clips)
      .filter((c) => !c.disabled && c.laneId === laneId && c.kind === 'media')
      .sort((a, b) => a.start - b.start);
    for (let i = 0; i < laneClips.length - 1; i += 1) {
      const a = laneClips[i];
      const b = laneClips[i + 1];
      const aEnd = a.start + a.length;
      if (Math.abs(b.start - aEnd) <= 30_000_000) {
        candidates.push({ clipA: a, clipB: b, seamTick: asTick(aEnd), dist: Math.abs(playhead - aEnd) });
      }
    }
  }
  if (candidates.length === 0) return null;
  if (selectedClipId) {
    const touching = candidates
      .filter((c) => c.clipA.id === selectedClipId || c.clipB.id === selectedClipId)
      .sort((a, b) => a.dist - b.dist);
    if (touching.length > 0) return touching[0];
  }
  candidates.sort((a, b) => a.dist - b.dist);
  return candidates[0];
}

/** Places a dual-clip transition centered across the best A|B seam, or attaches to the selected solo clip. */
export function applySmartTransitionToTimeline(
  doc: ExcatDocument,
  dispatcher: ExcatDispatcher,
  selectedClipId: string | null,
  playhead: Tick,
  effectId: string,
  params: Readonly<Record<string, number | string | boolean>> = {}
): SmartTransitionResult {
  const seq = doc.sequences[doc.activeSequenceId];
  if (!seq) return { mode: 'none', clipId: null };

  const seam = findBestVideoSeam(seq, selectedClipId, playhead);
  if (seam) {
    let effectLaneId = seq.laneOrder.find((id) => seq.lanes[id]?.kind === 'effect') ?? null;
    if (!effectLaneId) {
      const laneRes = dispatcher.dispatch({ op: 'laneAdd', kind: 'effect' });
      effectLaneId = laneRes.ok ? laneRes.changes.lanesChanged[0] : null;
    }
    if (!effectLaneId) return { mode: 'none', clipId: null };

    const reqSec = Math.max(0.15, Math.min(3.0, Number(params.durationSec ?? params.duration ?? 0.6)));
    const maxHalf = Math.floor(Math.min(seam.clipA.length, seam.clipB.length) * 0.45);
    const halfTicks = Math.max(secondsToTicks(0.08), Math.min(Math.floor(secondsToTicks(reqSec) / 2), maxHalf));
    const trStart = asTick(Math.max(0, seam.seamTick - halfTicks));
    const trLen = asLen(Math.max(secondsToTicks(0.15), halfTicks * 2));

    const overlapping = Object.values(seq.clips)
      .filter((c) => c.kind === 'transition' && c.start <= seam.seamTick && c.start + c.length >= seam.seamTick)
      .map((c) => c.id);
    if (overlapping.length > 0) dispatcher.dispatch({ op: 'clipRemove', clipIds: overlapping });

    const addRes = dispatcher.dispatch({ op: 'clipAdd', laneId: effectLaneId, kind: 'transition', mediaId: null, start: trStart, length: trLen });
    if (addRes.ok && addRes.changes.clipsAdded[0]) {
      const trId = addRes.changes.clipsAdded[0];
      dispatcher.dispatch({ op: 'effectAdd', clipId: trId, effectId, params });
      return { mode: 'seam', clipId: trId };
    }
    return { mode: 'none', clipId: null };
  }

  if (selectedClipId && seq.clips[selectedClipId]) {
    const clip = seq.clips[selectedClipId];
    const targetEdge = String(params.edge ?? 'in');
    for (const fx of clip.effects) {
      if (fx.effectId.startsWith('transition:') && String(fx.params.edge ?? 'in') === targetEdge) {
        dispatcher.dispatch({ op: 'effectRemove', clipId: selectedClipId, fxId: fx.id });
      }
    }
    dispatcher.dispatch({ op: 'effectAdd', clipId: selectedClipId, effectId, params });
    return { mode: 'clip', clipId: selectedClipId };
  }
  return { mode: 'none', clipId: null };
}
