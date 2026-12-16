// SPDX-License-Identifier: MIT

import { renderBodyEffectLayer } from '../ai/body-fx-renderer';
import {
  applyColorEffectsToRgba,
  applyMasksToRgba,
  applyStylizeEffectsToRgba,
  evaluateClipMotion,
  resolveEffectParams,
  type EffectDescriptor,
  type ResolvedEffect,
} from '../effects/index';
import { renderDualClipTransitionRgba } from './dual-clip-transition-cpu';
import { renderNatureParticlesCanvas2D } from './particle-renderer';
import { getReferenceScenes, THUMB_H, THUMB_W } from './thumbnail-scenes';
import { normalizeTransitionParams } from './transition-shader-spec';

export interface CustomThumbPair {
  readonly bufA: Uint8ClampedArray;
  readonly bufB: Uint8ClampedArray;
}

export function getDefaultThumbProgress(desc: EffectDescriptor): number {
  if (desc.category === 'transition') {
    if (desc.id === 'transition:tv-shutoff') return 0.36;
    if (desc.id === 'transition:dip-black' || desc.id === 'transition:dip-white') return 0.38;
    if (desc.id === 'transition:additive-dissolve') return 0.5;
    return 0.46;
  }
  if (desc.category === 'animation') return 0.28;
  return 0.55;
}

function compositeOverBackdrop(fg: Uint8ClampedArray, bg: Uint8ClampedArray): void {
  for (let i = 0; i < fg.length; i += 4) {
    const a = fg[i + 3] / 255;
    const inv = 1 - a;
    fg[i] = Math.round(fg[i] * a + bg[i] * inv);
    fg[i + 1] = Math.round(fg[i + 1] * a + bg[i + 1] * inv);
    fg[i + 2] = Math.round(fg[i + 2] * a + bg[i + 2] * inv);
    fg[i + 3] = 255;
  }
}

function drawRgbaToCtx(ctx: CanvasRenderingContext2D, rgba: Uint8ClampedArray): void {
  const img = ctx.createImageData(THUMB_W, THUMB_H);
  img.data.set(rgba);
  ctx.putImageData(img, 0, 0);
}

/** Pure RGBA thumbnail synthesis using EXCat's exact Dual-Clip Transition, Color, Mask, Key & Stylize engines. */
export function renderDescriptorThumbnailRgba(
  desc: EffectDescriptor,
  progress01: number,
  customPair?: CustomThumbPair | null
): Uint8ClampedArray {
  const scenes = getReferenceScenes();
  const bufA = customPair?.bufA ?? scenes.bufA;
  const bufB = customPair?.bufB ?? scenes.bufB;
  const resolved: ResolvedEffect = {
    instanceId: 'thumb',
    effectId: desc.id,
    category: desc.category,
    params: resolveEffectParams(desc, {}),
  };

  if (desc.category === 'transition') {
    const out = new Uint8ClampedArray(THUMB_W * THUMB_H * 4);
    const np = normalizeTransitionParams(resolved.params);
    renderDualClipTransitionRgba(bufA, bufB, out, THUMB_W, THUMB_H, desc.id, progress01, { ...resolved.params, feather: np.feather });
    return out;
  }

  if (desc.category === 'key') {
    const out = new Uint8ClampedArray(scenes.chromaBuf);
    applyStylizeEffectsToRgba(out, THUMB_W, THUMB_H, [resolved]);
    compositeOverBackdrop(out, scenes.checkerBuf);
    return out;
  }

  if (desc.category === 'mask') {
    const out = new Uint8ClampedArray(bufA);
    applyMasksToRgba(out, THUMB_W, THUMB_H, [resolved]);
    compositeOverBackdrop(out, scenes.checkerBuf);
    return out;
  }

  const out = new Uint8ClampedArray(bufA);
  if (desc.category === 'color' || desc.category === 'lut') {
    applyColorEffectsToRgba(out, THUMB_W, THUMB_H, [resolved]);
    const splitX = Math.round(THUMB_W * 0.24);
    for (let y = 0; y < THUMB_H; y += 1) {
      for (let x = 0; x < splitX; x += 1) {
        const i = (y * THUMB_W + x) * 4;
        if (x === splitX - 1) { out[i] = 255; out[i + 1] = 255; out[i + 2] = 255; }
        else { out[i] = bufA[i]; out[i + 1] = bufA[i + 1]; out[i + 2] = bufA[i + 2]; }
      }
    }
    return out;
  }

  if (desc.category === 'stylize') {
    applyStylizeEffectsToRgba(out, THUMB_W, THUMB_H, [{ ...resolved, params: { ...resolved.params, _timeSec: progress01 * 1.4 } }]);
  }
  return out;
}

/** Renders 1:1 engine-authentic preview frame for any EffectDescriptor (RGBA + Canvas2D Animation/Body/Particles). */
export function renderDescriptorThumbnailToCtx(
  ctx: CanvasRenderingContext2D,
  desc: EffectDescriptor,
  progress01: number,
  customPair?: CustomThumbPair | null
): void {
  const scenes = getReferenceScenes();
  const bufA = customPair?.bufA ?? scenes.bufA;
  const resolved: ResolvedEffect = {
    instanceId: 'thumb',
    effectId: desc.id,
    category: desc.category,
    params: resolveEffectParams(desc, {}),
  };

  if (desc.category === 'animation') {
    ctx.fillStyle = '#0B0B10';
    ctx.fillRect(0, 0, THUMB_W, THUMB_H);
    const mod = evaluateClipMotion(progress01 * 1.2, 1.2, [resolved]);
    const tmp = document.createElement('canvas');
    tmp.width = THUMB_W; tmp.height = THUMB_H;
    const tCtx = tmp.getContext('2d');
    if (tCtx) drawRgbaToCtx(tCtx, bufA);
    ctx.save();
    ctx.globalAlpha = Math.max(0.08, mod.opacityMul);
    if (mod.wipeLeft > 0) {
      ctx.beginPath(); ctx.rect(THUMB_W * Math.min(1, mod.wipeLeft), 0, THUMB_W, THUMB_H); ctx.clip();
    }
    ctx.translate(THUMB_W * (0.5 + mod.dx), THUMB_H * (0.5 + mod.dy));
    ctx.rotate((mod.rotationDelta * Math.PI) / 180);
    ctx.scale(mod.scaleMul, mod.scaleMul);
    ctx.drawImage(tmp, -THUMB_W * 0.5, -THUMB_H * 0.5);
    ctx.restore();
    return;
  }

  if (desc.category === 'body') {
    drawRgbaToCtx(ctx, bufA);
    renderBodyEffectLayer(ctx, THUMB_W, THUMB_H, scenes.subjectMask, scenes.trailHistory, THUMB_W, THUMB_H, {
      effectId: desc.id,
      strokeSize: Number(resolved.params.stroke_size ?? resolved.params.outline_width ?? 16),
      glow: Number(resolved.params.glow ?? resolved.params.opacity ?? 80),
      trailCount: Number(resolved.params.trail_count ?? 4),
      mosaicSize: Number(resolved.params.mosaic_size ?? 14),
      timeSec: progress01 * 1.4,
    });
    return;
  }

  if (desc.category === 'particle') {
    drawRgbaToCtx(ctx, bufA);
    renderNatureParticlesCanvas2D(ctx, THUMB_W, THUMB_H, progress01 * 1.4, {
      effectId: desc.id,
      density: Number(resolved.params.density ?? 55),
      speed: Number(resolved.params.speed ?? 50),
      particleSize: Number(resolved.params.particle_size ?? 35),
      windAngleDeg: Number(resolved.params.wind_angle ?? 12),
      densityScale: 0.75,
    });
    return;
  }

  drawRgbaToCtx(ctx, renderDescriptorThumbnailRgba(desc, progress01, customPair));
}
