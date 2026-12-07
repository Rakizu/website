// SPDX-License-Identifier: MIT

import { ticksToSeconds } from '../core/ticks';
import { buildLut17Atlas2D, decodeLut17Base64 } from '../effects/lut-bridge';
import { renderFramePlanCanvas2D, type SourceFrameResolver } from './canvas2d-compositor';
import type { FramePlan, PlannedLayer } from './frame-planner';
import { ExcatWebGpuCompositor } from './webgpu-compositor';

export type CompositorBackendKind = 'webgpu' | 'canvas2d';

const GPU_SUPPORTED_COLOR = new Set(['color:adjust', 'color:vignette', 'lut:cube17']);
const GPU_SUPPORTED_STYLIZE = new Set(['stylize:chromatic']);

export class ExcatCompositorBridge {
  private gpuSurface: OffscreenCanvas | null = null;
  private gpu: ExcatWebGpuCompositor | null = null;
  private initStarted = false;
  public backend: CompositorBackendKind = 'canvas2d';

  async ensureInitialized(): Promise<CompositorBackendKind> {
    if (this.initStarted) return this.backend;
    this.initStarted = true;
    if (!ExcatWebGpuCompositor.isAvailable() || typeof OffscreenCanvas === 'undefined') {
      this.backend = 'canvas2d';
      return this.backend;
    }
    this.gpuSurface = new OffscreenCanvas(1920, 1080);
    this.gpu = await ExcatWebGpuCompositor.create(this.gpuSurface);
    this.backend = this.gpu ? 'webgpu' : 'canvas2d';
    return this.backend;
  }

  private canUseSingleLayerGpu(plan: FramePlan, src: CanvasImageSource | null): boolean {
    if (!this.gpu || !this.gpuSurface || !src || plan.layers.length !== 1) return false;
    const layer = plan.layers[0];
    return (
      layer.kind === 'media' &&
      layer.masks.length === 0 &&
      layer.blend === 'normal' &&
      layer.colorEffects.every((e) => GPU_SUPPORTED_COLOR.has(e.effectId)) &&
      layer.stylizeEffects.every((e) => GPU_SUPPORTED_STYLIZE.has(e.effectId)) &&
      layer.crop.left === 0 &&
      layer.crop.top === 0 &&
      layer.crop.right === 1 &&
      layer.crop.bottom === 1 &&
      layer.wipeLeft === 0 &&
      layer.dipAmount === 0
    );
  }

  render(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    plan: FramePlan,
    resolveSource: SourceFrameResolver
  ): void {
    const onlyLayer: PlannedLayer | undefined = plan.layers[0];
    const src = onlyLayer ? resolveSource(onlyLayer) : null;
    if (this.canUseSingleLayerGpu(plan, src) && this.gpu && this.gpuSurface && src && onlyLayer) {
      if (this.gpuSurface.width !== plan.width) this.gpuSurface.width = plan.width;
      if (this.gpuSurface.height !== plan.height) this.gpuSurface.height = plan.height;
      const adj = onlyLayer.colorEffects.find((e) => e.effectId === 'color:adjust');
      const vig = onlyLayer.colorEffects.find((e) => e.effectId === 'color:vignette');
      const lutFx = onlyLayer.colorEffects.find((e) => e.effectId === 'lut:cube17');
      const chrFx = onlyLayer.stylizeEffects.find((e) => e.effectId === 'stylize:chromatic');

      let lutStrength = 0;
      const rawB64 = typeof lutFx?.params.lutBase64 === 'string' ? lutFx.params.lutBase64 : '';
      if (rawB64) {
        const decoded = decodeLut17Base64(rawB64);
        if (decoded) {
          this.gpu.uploadLut17(rawB64.slice(0, 32), buildLut17Atlas2D(decoded).data);
          lutStrength = Number(lutFx?.params.strength ?? 1);
        }
      }

      try {
        this.gpu.renderLayerTexture(src, {
          exposure: Number(adj?.params.exposure ?? 0),
          contrast: Number(adj?.params.contrast ?? 0),
          saturation: Number(adj?.params.saturation ?? 0),
          temperature: Number(adj?.params.temperature ?? 0),
          vignette: Number(vig?.params.amount ?? 0),
          lutStrength,
          opacity: onlyLayer.transform.opacity,
          chromatic: Number(chrFx?.params.shift ?? 0) / Math.max(320, plan.width),
          x: onlyLayer.transform.x,
          y: onlyLayer.transform.y,
          scale: onlyLayer.transform.scale,
          rotationDeg: onlyLayer.transform.rotation,
          flipX: onlyLayer.transform.flipX,
          flipY: onlyLayer.transform.flipY,
          timeSec: ticksToSeconds(onlyLayer.tInClip),
        });
        ctx.clearRect(0, 0, plan.width, plan.height);
        ctx.drawImage(this.gpuSurface, 0, 0, plan.width, plan.height);
        return;
      } catch {
        // Transparent fallback to Canvas2D below if WebGPU frame fails.
      }
    }
    renderFramePlanCanvas2D(ctx, plan, resolveSource);
  }

  dispose(): void {
    this.gpu?.dispose();
    this.gpu = null;
    this.gpuSurface = null;
  }
}
