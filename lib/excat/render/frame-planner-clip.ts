// SPDX-License-Identifier: MIT

import { evaluateKeyframes, mapTimelineToSource } from '../core/keyframes';
import { asLen, ticksToSeconds, type TickLen } from '../core/ticks';
import type { ClipItem } from '../core/types';
import { evaluateClipMotion, getEffectDescriptor, resolveEffectParams, type ResolvedEffect } from '../effects/index';
import { computeStickerAnimationState } from '../text/stickers/sticker-motion';
import type { PlannedLayer } from './frame-planner';

const EMPTY_FX: readonly ResolvedEffect[] = Object.freeze([]);

export function evalClipEffects(clip: ClipItem, progress: number): ResolvedEffect[] {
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

export function planSingleClip(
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
  let colorEffects: ResolvedEffect[] | null = null;
  let bodyEffects: ResolvedEffect[] | null = null;
  let particleEffects: ResolvedEffect[] | null = null;
  let stylizeEffects: ResolvedEffect[] | null = null;
  let masks: ResolvedEffect[] | null = null;
  let motionEffects: ResolvedEffect[] | null = null;
  for (let i = 0; i < resolved.length; i += 1) {
    const e = resolved[i];
    if (e.category === 'color' || e.category === 'lut') (colorEffects ??= []).push(e);
    else if (e.category === 'body') (bodyEffects ??= []).push(e);
    else if (e.category === 'particle') (particleEffects ??= []).push(e);
    else if (e.category === 'stylize' || e.category === 'key') (stylizeEffects ??= []).push(e);
    else if (e.category === 'mask') (masks ??= []).push(e);
    if (e.category === 'transition' || e.category === 'animation' || e.effectId === 'vfx:camera-shake-pro' || e.effectId === 'vfx:rebound-swing') {
      (motionEffects ??= []).push(e);
    }
  }
  const activeMotionFx = motionEffects ?? EMPTY_FX;

  const motionT = motionWindowSec ? motionWindowSec.elapsed : ticksToSeconds(clampedT);
  const motionDur = motionWindowSec ? motionWindowSec.duration : ticksToSeconds(clip.length);
  const motion = evaluateClipMotion(motionT, motionDur, activeMotionFx);
  const stkAnim = clip.kind === 'shape' ? computeStickerAnimationState(ticksToSeconds(clip.length), ticksToSeconds(clampedT), clip.stickerMotion) : { opacityMul: 1, scaleMul: 1, loopPulse: 1 };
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
      scale: Math.max(0.01, evalNum('transform.scale', clip.transform.scale) * motion.scaleMul * stkAnim.scaleMul * stkAnim.loopPulse),
      rotation: evalNum('transform.rotation', clip.transform.rotation) + motion.rotationDelta,
      opacity: Math.max(0, Math.min(1, baseOpacity * motion.opacityMul * stkAnim.opacityMul)),
      flipX: clip.transform.flipX,
      flipY: clip.transform.flipY,
    },
    crop: clip.crop,
    blend: clip.blend,
    colorEffects: colorEffects ?? EMPTY_FX,
    stylizeEffects: stylizeEffects ?? EMPTY_FX,
    bodyEffects: bodyEffects ?? EMPTY_FX,
    particleEffects: particleEffects ?? EMPTY_FX,
    masks: masks ?? EMPTY_FX,
    wipeLeft: motion.wipeLeft,
    dipColor: motion.dipColor,
    dipAmount: motion.dipAmount,
    title: clip.title,
    typewriterProgress: activeMotionFx.some((e) => e.effectId === 'anim:typewriter') ? progress : undefined,
  };
}
