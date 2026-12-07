// SPDX-License-Identifier: MIT

import { evaluateKeyframes, mapTimelineToSource } from '../core/keyframes';
import { asLen, ticksToSeconds, type Tick, type TickLen } from '../core/ticks';
import type { BlendMode, ClipItem, ClipKind, CropRect, ExcatDocument, TitleSpec, Transform2D } from '../core/types';
import {
  evaluateClipMotion,
  getEffectDescriptor,
  resolveEffectParams,
  type ResolvedEffect,
} from '../effects/index';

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
      const keyName = `fx.${fx.id}.${spec.key}`;
      const track = clip.keyframes[keyName];
      if (track && track.length > 0) {
        const base = typeof fx.params[spec.key] === 'number' ? Number(fx.params[spec.key]) : spec.defaultValue;
        overrides[spec.key] = evaluateKeyframes(track, progress, base);
      }
    }
    out.push({
      instanceId: fx.id,
      effectId: fx.effectId,
      category: desc.category,
      params: resolveEffectParams(desc, fx.params, overrides),
    });
  }
  return out;
}

function planSingleClip(clip: ClipItem, tInClip: TickLen, extraOverlayEffects: readonly ResolvedEffect[]): PlannedLayer {
  const progress = clip.length > 0 ? tInClip / clip.length : 0;
  const evalNum = (prop: string, base: number) => evaluateKeyframes(clip.keyframes[prop] ?? [], progress, base);

  const resolved = [...evalClipEffects(clip, progress), ...extraOverlayEffects];
  const colorEffects = resolved.filter((e) => e.category === 'color' || e.category === 'lut');
  const stylizeEffects = resolved.filter((e) => e.category === 'stylize' || e.category === 'key');
  const masks = resolved.filter((e) => e.category === 'mask');
  const motionEffects = resolved.filter((e) => e.category === 'transition' || e.category === 'animation');

  const motion = evaluateClipMotion(ticksToSeconds(tInClip), ticksToSeconds(clip.length), motionEffects);
  const baseOpacity = Math.max(0, Math.min(1, evalNum('transform.opacity', clip.transform.opacity)));

  const transform: Transform2D = {
    x: evalNum('transform.x', clip.transform.x) + motion.dx,
    y: evalNum('transform.y', clip.transform.y) + motion.dy,
    scale: Math.max(0.01, evalNum('transform.scale', clip.transform.scale) * motion.scaleMul),
    rotation: evalNum('transform.rotation', clip.transform.rotation) + motion.rotationDelta,
    opacity: Math.max(0, Math.min(1, baseOpacity * motion.opacityMul)),
    flipX: clip.transform.flipX,
    flipY: clip.transform.flipY,
  };

  const crop: CropRect = {
    left: evalNum('crop.left', clip.crop.left),
    top: evalNum('crop.top', clip.crop.top),
    right: evalNum('crop.right', clip.crop.right),
    bottom: evalNum('crop.bottom', clip.crop.bottom),
  };

  return {
    clipId: clip.id,
    laneId: clip.laneId,
    kind: clip.kind,
    mediaId: clip.mediaId,
    sourceTime: mapTimelineToSource(clip, tInClip),
    tInClip,
    progress,
    transform,
    crop,
    blend: clip.blend,
    colorEffects,
    stylizeEffects,
    masks,
    wipeLeft: motion.wipeLeft,
    dipColor: motion.dipColor,
    dipAmount: motion.dipAmount,
    title: clip.title,
  };
}

export function planFrame(
  doc: ExcatDocument,
  at: Tick,
  opts?: { readonly sequenceId?: string }
): FramePlan {
  const seq = doc.sequences[opts?.sequenceId ?? doc.activeSequenceId];
  if (!seq) throw new Error(`Sequence not found: ${opts?.sequenceId ?? doc.activeSequenceId}`);

  const clipsByLane = new Map<string, ClipItem[]>();
  const overlayEffects: ResolvedEffect[] = [];

  for (const clip of Object.values(seq.clips)) {
    if (clip.disabled) continue;
    if (at >= clip.start && at < clip.start + clip.length) {
      const lane = seq.lanes[clip.laneId];
      if (!lane || lane.hidden) continue;
      if (clip.kind === 'transition' || clip.kind === 'effect') {
        const prog = clip.length > 0 ? (at - clip.start) / clip.length : 0;
        overlayEffects.push(...evalClipEffects(clip, prog));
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
    const active = clipsByLane.get(laneId) ?? [];
    active.sort((a, b) => a.start - b.start);
    for (const clip of active) {
      const extras = clip.kind === 'media' ? overlayEffects : [];
      layers.push(planSingleClip(clip, asLen(at - clip.start), extras));
    }
  }

  return {
    sequenceId: seq.id,
    at,
    width: seq.frame.width,
    height: seq.frame.height,
    background: seq.frame.background,
    layers,
  };
}
