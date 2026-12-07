// SPDX-License-Identifier: MIT

import type { BlendMode } from '../core/types';
import { applyColorEffectsToRgba, applyMasksToRgba, applyStylizeEffectsToRgba } from '../effects/index';
import { BUILTIN_STICKER_SHAPES, renderShapeCanvas2D } from '../text/shape-renderer';
import { renderStyledTitleCanvas2D } from '../text/title-layout';
import type { FramePlan, PlannedLayer } from './frame-planner';

export type SourceFrameResolver = (layer: PlannedLayer) => CanvasImageSource | null;

const COMPOSITE_MAP: Record<BlendMode, GlobalCompositeOperation> = {
  normal: 'source-over',
  screen: 'screen',
  multiply: 'multiply',
  overlay: 'overlay',
  add: 'lighter',
  'soft-light': 'soft-light',
};

function sourceDimensions(src: CanvasImageSource): { width: number; height: number } {
  const s = src as { videoWidth?: number; videoHeight?: number; naturalWidth?: number; naturalHeight?: number; width?: number; height?: number };
  const w = s.videoWidth || s.naturalWidth || (typeof s.width === 'number' ? s.width : 0) || 1920;
  const h = s.videoHeight || s.naturalHeight || (typeof s.height === 'number' ? s.height : 0) || 1080;
  return { width: w, height: h };
}

function createScratchSurface(width: number, height: number): HTMLCanvasElement | OffscreenCanvas | null {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  if (typeof document !== 'undefined') {
    const el = document.createElement('canvas');
    el.width = width;
    el.height = height;
    return el;
  }
  return null;
}

function applyPixelPasses(src: CanvasImageSource, layer: PlannedLayer): CanvasImageSource {
  const blurFx = layer.stylizeEffects.find((e) => e.effectId === 'stylize:blur');
  const needsPixels =
    layer.colorEffects.length > 0 ||
    layer.masks.length > 0 ||
    layer.stylizeEffects.some((e) => e.effectId !== 'stylize:blur');
  if (!needsPixels && !blurFx) return src;

  const { width, height } = sourceDimensions(src);
  const surface = createScratchSurface(width, height);
  if (!surface) return src;
  const sCtx = surface.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!sCtx) return src;

  if (blurFx) {
    sCtx.filter = `blur(${Number(blurFx.params.radius ?? 4)}px)`;
  }
  sCtx.drawImage(src, 0, 0, width, height);
  sCtx.filter = 'none';

  if (needsPixels) {
    const img = sCtx.getImageData(0, 0, width, height);
    if (layer.colorEffects.length > 0) applyColorEffectsToRgba(img.data, width, height, layer.colorEffects);
    if (layer.stylizeEffects.length > 0) applyStylizeEffectsToRgba(img.data, width, height, layer.stylizeEffects);
    if (layer.masks.length > 0) applyMasksToRgba(img.data, width, height, layer.masks);
    sCtx.putImageData(img, 0, 0);
  }
  return surface;
}

export function renderFramePlanCanvas2D(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  plan: FramePlan,
  resolveSource: SourceFrameResolver
): void {
  ctx.save();
  ctx.fillStyle = plan.background || '#000000';
  ctx.fillRect(0, 0, plan.width, plan.height);

  for (const layer of plan.layers) {
    if (layer.transform.opacity <= 0.001) continue;
    ctx.save();
    ctx.globalAlpha = layer.transform.opacity;
    ctx.globalCompositeOperation = COMPOSITE_MAP[layer.blend] ?? 'source-over';

    if (layer.wipeLeft > 0.001) {
      const cutX = plan.width * Math.min(1, layer.wipeLeft);
      ctx.beginPath();
      ctx.rect(cutX, 0, plan.width - cutX, plan.height);
      ctx.clip();
    }

    ctx.translate(plan.width * (0.5 + layer.transform.x), plan.height * (0.5 + layer.transform.y));
    ctx.rotate((layer.transform.rotation * Math.PI) / 180);
    ctx.scale(
      layer.transform.scale * (layer.transform.flipX ? -1 : 1),
      layer.transform.scale * (layer.transform.flipY ? -1 : 1)
    );

    if (layer.title && (layer.kind === 'title' || layer.kind === 'caption')) {
      renderStyledTitleCanvas2D(ctx, layer.title, plan.width, plan.height, layer.kind === 'caption');
    } else if (layer.kind === 'shape') {
      const shapeId = layer.colorEffects[0]?.params.name ?? layer.mediaId;
      const entry = BUILTIN_STICKER_SHAPES.find((s) => s.id === shapeId) ?? BUILTIN_STICKER_SHAPES[0];
      renderShapeCanvas2D(ctx, entry.spec, plan.width, plan.height);
    } else {
      const rawSrc = resolveSource(layer);
      if (rawSrc) {
        const processed = applyPixelPasses(rawSrc, layer);
        const dims = sourceDimensions(processed);
        const sx = Math.max(0, Math.min(dims.width - 1, Math.round(layer.crop.left * dims.width)));
        const sy = Math.max(0, Math.min(dims.height - 1, Math.round(layer.crop.top * dims.height)));
        const sw = Math.max(1, Math.round((layer.crop.right - layer.crop.left) * dims.width));
        const sh = Math.max(1, Math.round((layer.crop.bottom - layer.crop.top) * dims.height));
        const fit = Math.min(plan.width / sw, plan.height / sh);
        const dw = sw * fit;
        const dh = sh * fit;
        ctx.drawImage(processed, sx, sy, sw, sh, -dw * 0.5, -dh * 0.5, dw, dh);
      }
    }

    if (layer.dipColor && layer.dipAmount > 0.001) {
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = Math.min(1, layer.dipAmount);
      ctx.fillStyle = layer.dipColor;
      ctx.fillRect(0, 0, plan.width, plan.height);
    }
    ctx.restore();
  }
  ctx.restore();
}
