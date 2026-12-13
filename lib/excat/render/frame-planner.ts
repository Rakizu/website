// SPDX-License-Identifier: MIT

import { MAX_SUBCOMP_DEPTH, SUBCOMP_PREFIX } from '../core/sequence-dag';
import { asLen, ticksToSeconds, type Tick, type TickLen } from '../core/ticks';
import type { BlendMode, ClipItem, ClipKind, CropRect, ExcatDocument, TitleSpec, Transform2D } from '../core/types';
import type { ResolvedEffect } from '../effects/index';
import type { ActiveSeamTransition } from './dual-clip-transition-cpu';
import { evalClipEffects, planSingleClip } from './frame-planner-clip';

export interface PlannedLayer {
  readonly clipId: string;
  readonly laneId: string;
  readonly kind: ClipKind;
  readonly mediaId: string | null;
  readonly sourceTime: Tick;
  readonly tInClip: TickLen;
  readonly progress: number;
  readonly transform: Transform2D;
  readonly crop: CropRect;
  readonly blend: BlendMode;
  readonly colorEffects: readonly ResolvedEffect[];
  readonly stylizeEffects: readonly ResolvedEffect[];
  readonly bodyEffects: readonly ResolvedEffect[];
  readonly particleEffects: readonly ResolvedEffect[];
  readonly masks: readonly ResolvedEffect[];
  readonly wipeLeft: number;
  readonly dipColor: string | null;
  readonly dipAmount: number;
  readonly title: TitleSpec | null;
  readonly typewriterProgress?: number;
}

export interface FramePlan {
  readonly sequenceId: string;
  readonly at: Tick;
  readonly width: number;
  readonly height: number;
  readonly background: string;
  readonly layers: readonly PlannedLayer[];
  readonly activeTransition?: ActiveSeamTransition;
  readonly subPlans?: Readonly<Record<string, FramePlan>>;
}

export function planFrame(
  doc: ExcatDocument,
  at: Tick,
  opts?: { readonly sequenceId?: string; readonly _depth?: number; readonly _seen?: ReadonlySet<string> }
): FramePlan {
  const seq = doc.sequences[opts?.sequenceId ?? doc.activeSequenceId];
  if (!seq) throw new Error(`Sequence not found: ${opts?.sequenceId ?? doc.activeSequenceId}`);

  const clipsByLane = new Map<string, ClipItem[]>();
  const globalEffects: ResolvedEffect[] = [];
  const targetedEffects = new Map<string, ResolvedEffect[]>();
  const activeTransitions: ClipItem[] = [];

  for (const clip of Object.values(seq.clips)) {
    if (clip.disabled) continue;
    if (at >= clip.start && at < clip.start + clip.length) {
      const lane = seq.lanes[clip.laneId];
      if (!lane || lane.hidden) continue;
      if (clip.kind === 'transition' || clip.kind === 'effect') {
        const prog = clip.length > 0 ? (at - clip.start) / clip.length : 0;
        const evald = evalClipEffects(clip, prog);
        if (clip.kind === 'transition') {
          activeTransitions.push(clip);
          globalEffects.push(...evald);
        } else if (clip.targetClipId) {
          const list = targetedEffects.get(clip.targetClipId) ?? [];
          list.push(...evald);
          targetedEffects.set(clip.targetClipId, list);
        } else {
          globalEffects.push(...evald);
        }
        continue;
      }
      const list = clipsByLane.get(clip.laneId) ?? [];
      list.push(clip);
      clipsByLane.set(clip.laneId, list);
    }
  }

  const layers: PlannedLayer[] = [];
  let activeTransition: ActiveSeamTransition | undefined;
  for (const laneId of seq.laneOrder) {
    const lane = seq.lanes[laneId];
    if (!lane || lane.hidden || lane.kind === 'audio' || lane.kind === 'effect') continue;

    if (lane.kind === 'video' && activeTransitions.length > 0) {
      const tr = activeTransitions[0];
      const laneClips = Object.values(seq.clips).filter((c) => !c.disabled && c.laneId === laneId && c.kind === 'media').sort((a, b) => a.start - b.start);
      const trEnd = tr.start + tr.length;
      let matchedPair: [ClipItem, ClipItem] | null = null;
      for (let i = 0; i < laneClips.length - 1; i += 1) {
        const a = laneClips[i], b = laneClips[i + 1];
        const aEnd = a.start + a.length;
        if (aEnd > tr.start && aEnd < trEnd && Math.abs(b.start - aEnd) <= 30_000_000) {
          matchedPair = [a, b];
          break;
        }
      }
      if (matchedPair) {
        const [a, b] = matchedPair;
        const durSec = Math.max(0.05, ticksToSeconds(tr.length));
        const elapsed = Math.max(0, ticksToSeconds(asLen(at - tr.start)));
        const trFx = evalClipEffects(tr, durSec > 0 ? Math.min(1, elapsed / durSec) : 0)[0];
        if (trFx && !activeTransition) {
          activeTransition = { effectId: trFx.effectId, progress: Math.max(0, Math.min(1, elapsed / durSec)), clipAId: a.id, clipBId: b.id, params: trFx.params };
        }
        layers.push(planSingleClip(a, asLen(at - a.start), [...(targetedEffects.get(a.id) ?? []), ...globalEffects], { elapsed, duration: durSec, edge: 'out' }));
        layers.push(planSingleClip(b, asLen(Math.max(0, at - b.start)), [...(targetedEffects.get(b.id) ?? []), ...globalEffects], { elapsed, duration: durSec, edge: 'in' }));
        continue;
      }
    }

    const active = (clipsByLane.get(laneId) ?? []).sort((a, b) => a.start - b.start);
    for (const clip of active) {
      const extras = clip.kind === 'media' ? [...(targetedEffects.get(clip.id) ?? []), ...globalEffects] : [];
      layers.push(planSingleClip(clip, asLen(at - clip.start), extras));
    }
  }
  const depth = opts?._depth ?? 0;
  let subPlans: Record<string, FramePlan> | undefined;
  if (depth < MAX_SUBCOMP_DEPTH) {
    for (const l of layers) {
      if (l.mediaId?.startsWith(SUBCOMP_PREFIX)) {
        const childId = l.mediaId.slice(SUBCOMP_PREFIX.length);
        const key = `${childId}@${l.sourceTime}`;
        if (doc.sequences[childId] && !opts?._seen?.has(childId) && !subPlans?.[key]) {
          const seen = new Set(opts?._seen ?? [seq.id]);
          seen.add(childId);
          subPlans ??= {};
          subPlans[key] = planFrame(doc, l.sourceTime, { sequenceId: childId, _depth: depth + 1, _seen: seen });
        }
      }
    }
  }
  return { sequenceId: seq.id, at, width: seq.frame.width, height: seq.frame.height, background: seq.frame.background, layers, ...(activeTransition ? { activeTransition } : {}), ...(subPlans ? { subPlans } : {}) };
}
