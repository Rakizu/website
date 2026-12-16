// SPDX-License-Identifier: MIT

import type { FramePlan, PlannedLayer } from './frame-planner';

export interface DrawSkipInput {
  readonly plan: FramePlan;
  readonly capLongSide: number;
  readonly getFrameToken: (clipId: string) => number;
}

function hasDynamicLayerState(layer: PlannedLayer): boolean {
  if (layer.kind !== 'media' || !layer.mediaId || layer.title !== null) return true;
  return (
    layer.colorEffects.length > 0 ||
    layer.stylizeEffects.length > 0 ||
    layer.bodyEffects.length > 0 ||
    layer.particleEffects.length > 0 ||
    layer.masks.length > 0 ||
    layer.wipeLeft > 0 ||
    layer.dipAmount > 0
  );
}

/**
 * Builds a deterministic signature for steady live-video frames backed by rVFC.
 * Returns null whenever any dynamic pass (effects, transitions, sub-comps, unverified frames) is active.
 */
export function buildDrawSignature(input: DrawSkipInput): string | null {
  const { plan, capLongSide, getFrameToken } = input;
  if (plan.activeTransition) return null;
  if (plan.subPlans && Object.keys(plan.subPlans).length > 0) return null;

  const parts: string[] = [`${plan.sequenceId}|${plan.width}x${plan.height}|${plan.background}|${capLongSide}|${plan.layers.length}`];
  for (let i = 0; i < plan.layers.length; i++) {
    const l = plan.layers[i];
    if (hasDynamicLayerState(l)) return null;
    const token = getFrameToken(l.clipId);
    if (token < 0) return null;
    const t = l.transform;
    const c = l.crop;
    parts.push(
      `${l.clipId}:${token}:${l.blend}:${t.x.toFixed(4)},${t.y.toFixed(4)},${t.scale.toFixed(4)},${t.rotation.toFixed(3)},${t.opacity.toFixed(3)},${t.flipX ? 1 : 0},${t.flipY ? 1 : 0}:${c.left.toFixed(4)},${c.top.toFixed(4)},${c.right.toFixed(4)},${c.bottom.toFixed(4)}`
    );
  }
  return parts.join(';');
}

export function shouldSkipRedundantDraw(prevSig: string | null, nextSig: string | null): boolean {
  return prevSig !== null && nextSig !== null && prevSig === nextSig;
}
