// SPDX-License-Identifier: MIT

import { evaluateKeyframes, mapTimelineToSource } from '../core/keyframes';
import { asLen, ticksToSeconds, type Tick, type TickLen } from '../core/ticks';
import type { BlendMode, ClipItem, ClipKind, CropRect, ExcatDocument, TitleSpec, Transform2D } from '../core/types';
import { evaluateClipMotion, getEffectDescriptor, resolveEffectParams, type ResolvedEffect } from '../effects/index';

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
}

function evalClipEffects(clip: ClipItem, progress: number): ResolvedEffect[] {
  const out: ResolvedEffect[] = [];
  for (const fx of clip.effects) {
    if (!fx.enabled) continue;
    const desc = getEffectDescriptor(fx.effectId);
    if (!desc) continue;
    const overrides: Record<string, number> = {};
    for (const spec of desc.params) {
      if (spec.kind !== 'range') continue;
      const track = clip.keyframes[`fx.${fx.id}.${spec.key}`];
      if (track && track.length > 0) {
        const base = typeof fx.params[spec.key] === 'number' ? Number(fx.params[spec.key]) : spec.defaultValue;
        overrides[spec.key] = evaluateKeyframes(track, progress, base);
      }
    }
    out.push({ instanceId: fx.id, effectId: fx.effectId, category: desc.category, params: resolveEffectParams(desc, fx.params, overrides) });
  }
  return out;
}

function planSingleClip(
  clip: ClipItem,
  tInClip: TickLen,
  extraOverlayEffects: readonly ResolvedEffect[],
  motionWindowSec?: { readonly elapsed: number; readonly duration: number; readonly edge: 'in' | 'out' }
): PlannedLayer {
  const clampedT = asLen(Math.max(0, Math.min(Math.max(0, clip.length - 1), tInClip)));
  const progress = clip.length > 0 ? clampedT / clip.length : 0;
  const evalNum = (prop: string, base: number) => evaluateKeyframes(clip.keyframes[prop] ?? [], progress, base);

  const patchedOverlays = motionWindowSec
    ? extraOverlayEffects.map((e) => e.category === 'transition'
        ? { ...e, params: { ...e.params, edge: motionWindowSec.edge, durationSec: motionWindowSec.duration, _paired: true } }
        : e)
    : extraOverlayEffects;

  const resolved = [...evalClipEffects(clip, progress), ...patchedOverlays];
  const colorEffects = resolved.filter((e) => e.category === 'color' || e.category === 'lut');
  const stylizeEffects = resolved.filter((e) => e.category === 'stylize' || e.category === 'key');
  const masks = resolved.filter((e) => e.category === 'mask');
  const motionEffects = resolved.filter((e) => e.category === 'transition' || e.category === 'animation');

  const motionT = motionWindowSec ? motionWindowSec.elapsed : ticksToSeconds(clampedT);
  const motionDur = motionWindowSec ? motionWindowSec.duration : ticksToSeconds(clip.length);
  const motion = evaluateClipMotion(motionT, motionDur, motionEffects);
  const baseOpacity = Math.max(0, Math.min(1, evalNum('transform.opacity', clip.transform.opacity)));

  return {
    clipId: clip.id,
    laneId: clip.laneId,
    kind: clip.kind,
    mediaId: clip.mediaId,
    sourceTime: mapTimelineToSource(clip, clampedT),
    tInClip: clampedT,
    progress,
    transform: {
      x: evalNum('transform.x', clip.transform.x) + motion.dx,
      y: evalNum('transform.y', clip.transform.y) + motion.dy,
      scale: Math.max(0.01, evalNum('transform.scale', clip.transform.scale) * motion.scaleMul),
      rotation: evalNum('transform.rotation', clip.transform.rotation) + motion.rotationDelta,
      opacity: Math.max(0, Math.min(1, baseOpacity * motion.opacityMul)),
      flipX: clip.transform.flipX,
      flipY: clip.transform.flipY,
    },
    crop: {
      left: evalNum('crop.left', clip.crop.left),
      top: evalNum('crop.top', clip.crop.top),
      right: evalNum('crop.right', clip.crop.right),
      bottom: evalNum('crop.bottom', clip.crop.bottom),
    },
    blend: clip.blend,
    colorEffects,
    stylizeEffects,
    masks,
    wipeLeft: motion.wipeLeft,
    dipColor: motion.dipColor,
    dipAmount: motion.dipAmount,
    title: clip.title,
    typewriterProgress: motionEffects.some((e) => e.effectId === 'anim:typewriter') ? progress : undefined,
  };
}

export function planFrame(doc: ExcatDocument, at: Tick, opts?: { readonly sequenceId?: string }): FramePlan {
  const seq = doc.sequences[opts?.sequenceId ?? doc.activeSequenceId];
  if (!seq) throw new Error(`Sequence not found: ${opts?.sequenceId ?? doc.activeSequenceId}`);

  const clipsByLane = new Map<string, ClipItem[]>();
  const overlayEffects: ResolvedEffect[] = [];
  const activeTransitions: ClipItem[] = [];

  for (const clip of Object.values(seq.clips)) {
    if (clip.disabled) continue;
    if (at >= clip.start && at < clip.start + clip.length) {
      const lane = seq.lanes[clip.laneId];
      if (!lane || lane.hidden) continue;
      if (clip.kind === 'transition' || clip.kind === 'effect') {
        const prog = clip.length > 0 ? (at - clip.start) / clip.length : 0;
        overlayEffects.push(...evalClipEffects(clip, prog));
        if (clip.kind === 'transition') activeTransitions.push(clip);
        continue;
      }
      const list = clipsByLane.get(clip.laneId) ?? [];
      list.push(clip);
      clipsByLane.set(clip.laneId, list);
    }
  }

  const layers: PlannedLayer[] = [];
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
        layers.push(planSingleClip(a, asLen(at - a.start), overlayEffects, { elapsed, duration: durSec, edge: 'out' }));
        layers.push(planSingleClip(b, asLen(Math.max(0, at - b.start)), overlayEffects, { elapsed, duration: durSec, edge: 'in' }));
        continue;
      }
    }

    const active = (clipsByLane.get(laneId) ?? []).sort((a, b) => a.start - b.start);
    for (const clip of active) {
      layers.push(planSingleClip(clip, asLen(at - clip.start), clip.kind === 'media' ? overlayEffects : []));
    }
  }

  return { sequenceId: seq.id, at, width: seq.frame.width, height: seq.frame.height, background: seq.frame.background, layers };
}
