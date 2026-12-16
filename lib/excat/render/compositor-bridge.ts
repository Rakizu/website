// SPDX-License-Identifier: MIT

import { excatHardwareChannel } from '../host/hardware-channel';
import {
  COMPOSITE_MAP,
  renderFramePlanCanvas2D,
  renderSingleLayerCanvas2D,
  type SourceFrameResolver,
} from './canvas2d-compositor';
import type { FramePlan } from './frame-planner';
import { buildGpuLayerUniforms } from './gpu-layer-params';
import { renderBodyEffectsOverlay, type RenderLayerExtras } from './layer-fx-overlay';
import { renderNatureParticlesCanvas2D } from './particle-renderer';
import { ExcatWebGpuCompositor } from './webgpu-compositor';

export type CompositorBackendKind = 'webgpu' | 'canvas2d';

export class ExcatCompositorBridge {
  private gpuSurface: OffscreenCanvas | null = null;
  private gpu: ExcatWebGpuCompositor | null = null;
  private initStarted = false;
  private initPromise: Promise<CompositorBackendKind> | null = null;
  private gen = 0;
  public backend: CompositorBackendKind = 'canvas2d';

  __setGpuForTest(gpu: ExcatWebGpuCompositor, surface: OffscreenCanvas): void {
    this.initStarted = true;
    this.initPromise = null;
    this.gpu = gpu;
    this.gpuSurface = surface;
    this.backend = 'webgpu';
  }

  async ensureInitialized(): Promise<CompositorBackendKind> {
    if (this.gpu && this.gpuSurface) return this.backend;
    if (this.initPromise) return this.initPromise;
    this.initStarted = true;
    if (!ExcatWebGpuCompositor.isAvailable() || typeof OffscreenCanvas === 'undefined') {
      this.backend = 'canvas2d';
      return this.backend;
    }
    const myGen = this.gen;
    this.initPromise = (async () => {
      const surface = new OffscreenCanvas(640, 360);
      const gpu = await ExcatWebGpuCompositor.create(surface);
      if (myGen !== this.gen) {
        gpu?.dispose();
        return 'canvas2d' as const;
      }
      this.gpuSurface = gpu ? surface : null;
      this.gpu = gpu;
      this.backend = gpu ? 'webgpu' : 'canvas2d';
      this.initPromise = null;
      return this.backend;
    })();
    return this.initPromise;
  }

  render(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    plan: FramePlan,
    resolveSource: SourceFrameResolver,
    extras?: RenderLayerExtras
  ): void {
    if (!this.gpu || !this.gpuSurface || plan.activeTransition || (plan.subPlans && Object.keys(plan.subPlans).length > 0)) {
      excatHardwareChannel.recordRenderPath('canvas2d');
      renderFramePlanCanvas2D(ctx, plan, resolveSource, extras);
      return;
    }

    if (this.gpuSurface.width !== plan.width) this.gpuSurface.width = plan.width;
    if (this.gpuSurface.height !== plan.height) this.gpuSurface.height = plan.height;

    ctx.save();
    ctx.fillStyle = plan.background || '#000000';
    ctx.fillRect(0, 0, plan.width, plan.height);

    for (const layer of plan.layers) {
      if (layer.transform.opacity <= 0.001) continue;
      if (layer.kind === 'media') {
        const src = resolveSource(layer);
        if (!src) continue;
        const s = src as { videoWidth?: number; naturalWidth?: number; width?: number; videoHeight?: number; naturalHeight?: number; height?: number };
        const srcW = s.videoWidth || s.naturalWidth || (typeof s.width === 'number' ? s.width : plan.width);
        const srcH = s.videoHeight || s.naturalHeight || (typeof s.height === 'number' ? s.height : plan.height);
        const mapped = buildGpuLayerUniforms(layer, plan.width, plan.height, srcW, srcH);
        if (mapped.supported) {
          try {
            if (mapped.lutKey && mapped.lutAtlas) this.gpu.uploadLut17(mapped.lutKey, mapped.lutAtlas);
            this.gpu.renderLayerUniforms(src, mapped.uniforms);
            ctx.save();
            ctx.globalCompositeOperation = COMPOSITE_MAP[layer.blend] ?? 'source-over';
            ctx.drawImage(this.gpuSurface, 0, 0, plan.width, plan.height);
            ctx.restore();
            if (layer.bodyEffects.length > 0) renderBodyEffectsOverlay(ctx, plan.width, plan.height, layer, src, extras);
            for (const pFx of layer.particleEffects) {
              renderNatureParticlesCanvas2D(ctx, plan.width, plan.height, Number(layer.tInClip) / 705_600_000, {
                effectId: pFx.effectId,
                density: Number(pFx.params.density ?? 40),
                speed: Number(pFx.params.speed ?? 50),
                particleSize: Number(pFx.params.particle_size ?? 35),
                windAngleDeg: Number(pFx.params.wind_angle ?? 10),
              });
            }
            continue;
          } catch {
            // Fallback gracefully to single-layer Canvas2D if GPU upload throws.
          }
        }
      }
      renderSingleLayerCanvas2D(ctx, plan.width, plan.height, layer, resolveSource, extras);
    }
    ctx.restore();
  }

  dispose(): void {
    this.gen += 1;
    this.initPromise = null;
    this.initStarted = false;
    this.backend = 'canvas2d';
    this.gpu?.dispose();
    this.gpu = null;
    this.gpuSurface = null;
  }
}
