// SPDX-License-Identifier: MIT

import { SUBCOMP_PREFIX } from '../core/sequence-dag';
import { ticksToSeconds } from '../core/ticks';
import type { BlendMode } from '../core/types';
import { applyColorEffectsToRgba, applyMasksToRgba, applyStylizeEffectsToRgba } from '../effects/index';
import { renderStyledTitleCanvas2D } from '../text/title-layout';
import type { FramePlan, PlannedLayer } from './frame-planner';
import { renderDualClipSeamOnCanvas2D } from './dual-clip-transition-cpu';
import { renderBodyEffectsOverlay, renderStickerShapeWithExtras, type RenderLayerExtras } from './layer-fx-overlay';
import { renderNatureParticlesCanvas2D } from './particle-renderer';
import { acquirePooledSurface } from './surface-pool';

export type SourceFrameResolver = (layer: PlannedLayer) => CanvasImageSource | null;

export const COMPOSITE_MAP: Record<BlendMode, GlobalCompositeOperation> = {
  normal: 'source-over',
  screen: 'screen',
  multiply: 'multiply',
  overlay: 'overlay',
  add: 'lighter',
  'soft-light': 'soft-light',
  difference: 'difference',
};

function sourceDimensions(src: CanvasImageSource): { width: number; height: number } {
  const s = src as { videoWidth?: number; videoHeight?: number; naturalWidth?: number; naturalHeight?: number; width?: number; height?: number };
  const w = s.videoWidth || s.naturalWidth || (typeof s.width === 'number' ? s.width : 0) || 1920;
  const h = s.videoHeight || s.naturalHeight || (typeof s.height === 'number' ? s.height : 0) || 1080;
  return { width: w, height: h };
}

function applyPixelPasses(src: CanvasImageSource, layer: PlannedLayer, maxW: number, maxH: number): CanvasImageSource {
  const blurFx = layer.stylizeEffects.find((e) => e.effectId === 'stylize:blur');
  const needsPixels =
    layer.colorEffects.length > 0 ||
    layer.masks.length > 0 ||
    layer.stylizeEffects.some((e) => e.effectId !== 'stylize:blur');
  if (!needsPixels && !blurFx) return src;

  const natural = sourceDimensions(src);
  const scale = Math.min(1, maxW / Math.max(1, natural.width), maxH / Math.max(1, natural.height));
  const width = Math.max(2, Math.round(natural.width * scale));
  const height = Math.max(2, Math.round(natural.height * scale));
  const surface = acquirePooledSurface(width, height, `fx_${layer.clipId}`);
  if (!surface) return src;
  const sCtx = surface.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!sCtx) return src;

  sCtx.clearRect(0, 0, width, height);
  if (blurFx) sCtx.filter = `blur(${Number(blurFx.params.radius ?? 4) * scale}px)`;
  sCtx.drawImage(src, 0, 0, width, height);
  sCtx.filter = 'none';

  if (needsPixels) {
    const img = sCtx.getImageData(0, 0, width, height);
    const timeSec = ticksToSeconds(layer.tInClip);
    const withTime = (list: typeof layer.stylizeEffects) =>
      list.map((fx) => ({ ...fx, params: { ...fx.params, _timeSec: timeSec } }));
    if (layer.colorEffects.length > 0) applyColorEffectsToRgba(img.data, width, height, layer.colorEffects);
    if (layer.stylizeEffects.length > 0) applyStylizeEffectsToRgba(img.data, width, height, withTime(layer.stylizeEffects));
    if (layer.masks.length > 0) applyMasksToRgba(img.data, width, height, layer.masks);
    sCtx.putImageData(img, 0, 0);
  }
  return surface;
}

export function renderSingleLayerCanvas2D(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  planW: number,
  planH: number,
  layer: PlannedLayer,
  resolveSource: SourceFrameResolver,
  extras?: RenderLayerExtras
): void {
  if (layer.transform.opacity <= 0.001) return;
  ctx.save();
  ctx.globalAlpha = layer.transform.opacity;
  ctx.globalCompositeOperation = COMPOSITE_MAP[layer.blend] ?? 'source-over';

  if (layer.wipeLeft > 0.001) {
    const cutX = planW * Math.min(1, layer.wipeLeft);
    ctx.beginPath();
    ctx.rect(cutX, 0, planW - cutX, planH);
    ctx.clip();
  }

  ctx.translate(planW * (0.5 + layer.transform.x), planH * (0.5 + layer.transform.y));
  ctx.rotate((layer.transform.rotation * Math.PI) / 180);
  ctx.scale(layer.transform.scale * (layer.transform.flipX ? -1 : 1), layer.transform.scale * (layer.transform.flipY ? -1 : 1));

  if (layer.title && (layer.kind === 'title' || layer.kind === 'caption')) {
    renderStyledTitleCanvas2D(ctx, layer.title, planW, planH, layer.kind === 'caption', layer.typewriterProgress ?? 1);
  } else if (layer.kind === 'shape') {
    const shapeId = layer.colorEffects[0]?.params.name ?? layer.mediaId;
    renderStickerShapeWithExtras(ctx, String(shapeId ?? ''), planW, planH, layer, extras);
  } else {
    const rawSrc = resolveSource(layer);
    if (rawSrc) {
      const processed = applyPixelPasses(rawSrc, layer, planW, planH);
      const dims = sourceDimensions(processed);
      const sx = Math.max(0, Math.min(dims.width - 1, Math.round(layer.crop.left * dims.width)));
      const sy = Math.max(0, Math.min(dims.height - 1, Math.round(layer.crop.top * dims.height)));
      const sw = Math.max(1, Math.round((layer.crop.right - layer.crop.left) * dims.width));
      const sh = Math.max(1, Math.round((layer.crop.bottom - layer.crop.top) * dims.height));
      const fit = Math.min(planW / sw, planH / sh);
      ctx.drawImage(processed, sx, sy, sw, sh, -(sw * fit) * 0.5, -(sh * fit) * 0.5, sw * fit, sh * fit);
      if (layer.bodyEffects.length > 0) {
        ctx.save();
        ctx.translate(-(sw * fit) * 0.5, -(sh * fit) * 0.5);
        renderBodyEffectsOverlay(ctx, sw * fit, sh * fit, layer, rawSrc, extras);
        ctx.restore();
      }
    }
  }

  if (layer.dipColor && layer.dipAmount > 0.001) {
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = Math.min(1, layer.dipAmount);
    ctx.fillStyle = layer.dipColor;
    ctx.fillRect(0, 0, planW, planH);
  }
  ctx.restore();
  for (const pFx of layer.particleEffects) {
    renderNatureParticlesCanvas2D(ctx, planW, planH, ticksToSeconds(layer.tInClip), {
      effectId: pFx.effectId,
      density: Number(pFx.params.density ?? 40),
      speed: Number(pFx.params.speed ?? 50),
      particleSize: Number(pFx.params.particle_size ?? 35),
      windAngleDeg: Number(pFx.params.wind_angle ?? 10),
    });
  }
}

export function renderFramePlanCanvas2D(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  plan: FramePlan,
  resolveSource: SourceFrameResolver,
  extras?: RenderLayerExtras,
  inheritedSubCache?: Map<string, CanvasImageSource>
): void {
  ctx.save();
  ctx.fillStyle = plan.background || '#000000';
  ctx.fillRect(0, 0, plan.width, plan.height);
  const subCache = inheritedSubCache ?? new Map<string, CanvasImageSource>();
  const resolveWithSub: SourceFrameResolver = (layer) => {
    if (layer.mediaId?.startsWith(SUBCOMP_PREFIX) && plan.subPlans) {
      const k = `${layer.mediaId.slice(SUBCOMP_PREFIX.length)}@${layer.sourceTime}`;
      const hit = subCache.get(k);
      if (hit) return hit;
      const childPlan = plan.subPlans[k];
      if (childPlan) {
        const surf = acquirePooledSurface(childPlan.width, childPlan.height, `subcomp_${k}`);
        const cCtx = surf?.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
        if (surf && cCtx) {
          renderFramePlanCanvas2D(cCtx, childPlan, resolveSource, extras, subCache);
          subCache.set(k, surf);
          return surf;
        }
      }
    }
    return resolveSource(layer);
  };
  const seam = plan.activeTransition;
  let skipBId: string | null = null;
  for (const layer of plan.layers) {
    if (layer.clipId === skipBId) continue;
    if (seam && layer.clipId === seam.clipAId) {
      const layerB = plan.layers.find((x) => x.clipId === seam.clipBId);
      if (layerB && renderDualClipSeamOnCanvas2D(ctx, plan, seam, layer, layerB, (c, l) => renderSingleLayerCanvas2D(c, plan.width, plan.height, l, resolveWithSub, extras))) {
        skipBId = layerB.clipId;
        continue;
      }
    }
    renderSingleLayerCanvas2D(ctx, plan.width, plan.height, layer, resolveWithSub, extras);
  }
  ctx.restore();
}
