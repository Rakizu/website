// SPDX-License-Identifier: MIT

import { getCoreExecutionProfile } from '../core/device-tier';
import type { BlendMode } from '../core/types';
import { renderSingleLayerCanvas2D, type SourceFrameResolver } from './canvas2d-compositor';
import type { FramePlan, PlannedLayer } from './frame-planner';
import type { GpuMultipassRunner } from './gpu-multipass-runner';
import { planLayerGpuPasses } from './gpu-pass-planner';
import type { GpuTextureSourceRef } from './gpu-subcomp-cache';
import type { GpuTransitionRunner } from './gpu-transition-runner';
import type { GpuBlendMode, GpuClearColorLike } from './gpu-types';
import { renderBodyEffectsOverlay, type RenderLayerExtras } from './layer-fx-overlay';
import { renderNatureParticlesCanvas2D } from './particle-renderer';
import type { ExcatWebGpuCompositor } from './webgpu-compositor';

export function getGpuSourceDims(src: CanvasImageSource | GpuTextureSourceRef, fw: number, fh: number): [number, number] {
  if ('gpuTextureView' in src) return [src.width, src.height];
  const s = src as { videoWidth?: number; naturalWidth?: number; width?: number; videoHeight?: number; naturalHeight?: number; height?: number };
  return [s.videoWidth || s.naturalWidth || (typeof s.width === 'number' ? s.width : fw), s.videoHeight || s.naturalHeight || (typeof s.height === 'number' ? s.height : fh)];
}

export function parseHexClearColor(hex: string): GpuClearColorLike {
  const clean = (hex || '').trim().replace(/^#/, '');
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16) / 255 || 0,
      g: parseInt(clean[1] + clean[1], 16) / 255 || 0,
      b: parseInt(clean[2] + clean[2], 16) / 255 || 0,
      a: 1,
    };
  }
  if (clean.length === 6) {
    const n = parseInt(clean, 16);
    if (Number.isFinite(n)) return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255, a: 1 };
  }
  return { r: 0, g: 0, b: 0, a: 1 };
}

export function mapLayerGpuBlend(blend: BlendMode): GpuBlendMode | null {
  if (blend === 'normal') return 'normal';
  if (blend === 'add') return 'add';
  if (blend === 'screen') return 'screen';
  return null;
}

function isGpuSupportedMedia(layer: PlannedLayer): boolean {
  if (layer.kind !== 'media') return false;
  if (mapLayerGpuBlend(layer.blend) === null) return false;
  if (layer.wipeLeft > 0.001 || (layer.dipColor && layer.dipAmount > 0.001)) return false;
  return planLayerGpuPasses(layer, 640, 360, 640, 360, 0).supported;
}

export function canDirectPresentFrame(gpu: ExcatWebGpuCompositor, plan: FramePlan, extras?: RenderLayerExtras): boolean {
  if (!extras?.allowDirectPresent || !gpu.hasDisplayCanvas()) return false;
  const seam = plan.activeTransition;
  let gpuCount = 0;
  let seenOverlay = false;
  let skipBId: string | null = null;

  for (const layer of plan.layers) {
    if (layer.clipId === skipBId || layer.transform.opacity <= 0.001) continue;
    if (seam && layer.clipId === seam.clipAId) {
      const layerB = plan.layers.find((x) => x.clipId === seam.clipBId);
      if (layerB) {
        if (seenOverlay) return false;
        gpuCount += 1;
        skipBId = layerB.clipId;
        continue;
      }
    }
    if (isGpuSupportedMedia(layer)) {
      if (seenOverlay) return false;
      gpuCount += 1;
      if (layer.bodyEffects.length > 0 || layer.particleEffects.length > 0) seenOverlay = true;
      continue;
    }
    if ((layer.kind === 'title' || layer.kind === 'caption' || layer.kind === 'shape') && layer.blend === 'normal') {
      seenOverlay = true;
      continue;
    }
    return false;
  }
  return gpuCount >= 1;
}

export function renderDirectPresentFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  gpu: ExcatWebGpuCompositor,
  mpRunner: GpuMultipassRunner,
  trRunner: GpuTransitionRunner,
  resolveGpuSource: (layer: PlannedLayer) => CanvasImageSource | GpuTextureSourceRef | null,
  resolveRawSource: SourceFrameResolver,
  plan: FramePlan,
  rtW: number,
  rtH: number,
  dstW: number,
  dstH: number,
  prevOverlayDirty: boolean,
  extras?: RenderLayerExtras
): { readonly handled: boolean; readonly overlayDirty: boolean } {
  const profile = getCoreExecutionProfile();
  const swapView = gpu.getDisplaySwapchainView(rtW, rtH);
  const fmt = gpu.getCanvasFormat();
  const clearColor = parseHexClearColor(plan.background);
  const seam = plan.activeTransition;
  let skipBId: string | null = null;
  let gpuEncoded = 0;
  const bodyOverlays: { readonly layer: PlannedLayer; readonly src: CanvasImageSource }[] = [];
  const particleLayers: PlannedLayer[] = [];
  const canvas2dLayers: PlannedLayer[] = [];

  for (const layer of plan.layers) {
    if (layer.clipId === skipBId || layer.transform.opacity <= 0.001) continue;
    if (seam && layer.clipId === seam.clipAId) {
      const layerB = plan.layers.find((x) => x.clipId === seam.clipBId);
      const srcA = resolveGpuSource(layer);
      const srcB = layerB ? resolveGpuSource(layerB) : null;
      if (layerB && srcA && srcB) {
        const isFirst = gpuEncoded === 0;
        trRunner.renderTransition(gpu, mpRunner, seam, layer, layerB, srcA, srcB, rtW, rtH, profile.shaderLod, swapView, fmt, {
          loadOp: isFirst ? 'clear' : 'load',
          clearColor: isFirst ? clearColor : undefined,
          blendMode: isFirst ? 'none' : 'normal',
        });
        gpuEncoded += 1;
        skipBId = layerB.clipId;
        continue;
      }
      if (layerB) return { handled: false, overlayDirty: prevOverlayDirty };
    }
    if (layer.kind === 'media') {
      const src = resolveGpuSource(layer);
      if (!src) continue;
      const [srcW, srcH] = getGpuSourceDims(src, rtW, rtH);
      const mapped = planLayerGpuPasses(layer, rtW, rtH, srcW, srcH, profile.shaderLod);
      if (!mapped.supported) return { handled: false, overlayDirty: prevOverlayDirty };
      if (mapped.lutKey && mapped.lutAtlas) gpu.uploadLut17(mapped.lutKey, mapped.lutAtlas);
      if (mapped.curveLut256) gpu.uploadCurveLut1D(mapped.curveLut256);
      const isFirst = gpuEncoded === 0;
      const gpuBlend = mapLayerGpuBlend(layer.blend) ?? 'normal';
      mpRunner.renderPasses(gpu, src, mapped.uniforms, mapped.extraPasses, rtW, rtH, profile.shaderLod === 2, swapView, fmt, true, {
        loadOp: isFirst ? 'clear' : 'load',
        clearColor: isFirst ? clearColor : undefined,
        blendMode: gpuBlend,
      });
      gpuEncoded += 1;
      if (layer.bodyEffects.length > 0 && !('gpuTextureView' in src)) bodyOverlays.push({ layer, src });
      if (layer.particleEffects.length > 0) particleLayers.push(layer);
      continue;
    }
    canvas2dLayers.push(layer);
  }

  if (gpuEncoded === 0) return { handled: false, overlayDirty: prevOverlayDirty };
  const has2d = bodyOverlays.length > 0 || particleLayers.length > 0 || canvas2dLayers.length > 0;
  if (!has2d) {
    if (prevOverlayDirty) ctx.clearRect(0, 0, dstW, dstH);
    return { handled: true, overlayDirty: false };
  }
  ctx.save();
  ctx.clearRect(0, 0, dstW, dstH);
  for (const b of bodyOverlays) renderBodyEffectsOverlay(ctx, plan.width, plan.height, b.layer, b.src, extras);
  for (const pLayer of particleLayers) {
    for (const pFx of pLayer.particleEffects) {
      renderNatureParticlesCanvas2D(ctx, plan.width, plan.height, Number(pLayer.tInClip) / 705_600_000, {
        effectId: pFx.effectId, density: Number(pFx.params.density ?? 40), speed: Number(pFx.params.speed ?? 50),
        particleSize: Number(pFx.params.particle_size ?? 35), windAngleDeg: Number(pFx.params.wind_angle ?? 10), densityScale: profile.particleScale,
      });
    }
  }
  for (const cLayer of canvas2dLayers) renderSingleLayerCanvas2D(ctx, plan.width, plan.height, cLayer, resolveRawSource, extras);
  ctx.restore();
  return { handled: true, overlayDirty: true };
}
