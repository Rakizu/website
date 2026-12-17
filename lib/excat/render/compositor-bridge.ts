// SPDX-License-Identifier: MIT

import { getCoreExecutionProfile } from '../core/device-tier';
import { SUBCOMP_PREFIX } from '../core/sequence-dag';
import { excatHardwareChannel } from '../host/hardware-channel';
import { COMPOSITE_MAP, renderFramePlanCanvas2D, renderSingleLayerCanvas2D, type SourceFrameResolver } from './canvas2d-compositor';
import type { FramePlan, PlannedLayer } from './frame-planner';
import { canDirectPresentFrame, getGpuSourceDims, renderDirectPresentFrame } from './gpu-direct-present';
import { GpuMultipassRunner } from './gpu-multipass-runner';
import { planLayerGpuPasses } from './gpu-pass-planner';
import { GpuSubcompCache, type GpuTextureSourceRef } from './gpu-subcomp-cache';
import { GpuTransitionRunner } from './gpu-transition-runner';
import type { GpuCanvasContextLike } from './gpu-types';
import { renderBodyEffectsOverlay, type RenderLayerExtras } from './layer-fx-overlay';
import { renderNatureParticlesCanvas2D } from './particle-renderer';
import { ExcatWebGpuCompositor } from './webgpu-compositor';

export type CompositorBackendKind = 'webgpu' | 'canvas2d';

const GPU_RECOVERY_COOLDOWN_MS = 30_000;
const MAX_CONSECUTIVE_GPU_LOSSES = 5;

export class ExcatCompositorBridge {
  private gpuSurface: OffscreenCanvas | null = null;
  private gpu: ExcatWebGpuCompositor | null = null;
  private readonly mpRunner = new GpuMultipassRunner();
  private readonly trRunner = new GpuTransitionRunner();
  private readonly subCache = new GpuSubcompCache();
  private initPromise: Promise<CompositorBackendKind> | null = null;
  private backendListener: ((b: CompositorBackendKind) => void) | null = null;
  private displayCanvas: HTMLCanvasElement | null = null;
  private lastRecoveryMs = 0;
  private consecutiveLostCount = 0;
  private gen = 0;
  private overlayDirty = true;
  public backend: CompositorBackendKind = 'canvas2d';

  setBackendListener(fn: ((b: CompositorBackendKind) => void) | null): void { this.backendListener = fn; }
  attachDisplayCanvas(canvas: HTMLCanvasElement | null): void { this.displayCanvas = canvas; this.gpu?.attachDisplayCanvas?.(canvas); }

  private wireLostRecovery(gpu: ExcatWebGpuCompositor): void {
    gpu.setOnLost?.(() => {
      if (this.gpu !== gpu) return;
      this.subCache.dispose();
      this.gpu = null; this.backend = 'canvas2d'; this.backendListener?.('canvas2d');
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const cooldownOk = this.lastRecoveryMs === 0 || now - this.lastRecoveryMs >= GPU_RECOVERY_COOLDOWN_MS;
      if (this.consecutiveLostCount < MAX_CONSECUTIVE_GPU_LOSSES && cooldownOk) {
        this.lastRecoveryMs = now;
        this.consecutiveLostCount += 1;
        void this.ensureInitialized().then((b) => this.backendListener?.(b));
      }
    });
  }

  __setGpuForTest(gpu: ExcatWebGpuCompositor, surface: OffscreenCanvas, displayCtx?: GpuCanvasContextLike): void {
    this.initPromise = null; this.lastRecoveryMs = 0; this.consecutiveLostCount = 0;
    this.gpu = gpu; this.gpuSurface = surface; this.backend = 'webgpu';
    if (displayCtx) gpu.attachDisplayCanvas?.(null, displayCtx);
    this.wireLostRecovery(gpu);
  }

  async ensureInitialized(): Promise<CompositorBackendKind> {
    if (this.gpu && this.gpuSurface && !this.gpu.isDeviceLost) return this.backend;
    if (this.initPromise) return this.initPromise;
    if (!ExcatWebGpuCompositor.isAvailable() || typeof OffscreenCanvas === 'undefined') { this.backend = 'canvas2d'; return this.backend; }
    const myGen = this.gen;
    this.initPromise = (async () => {
      const surface = new OffscreenCanvas(640, 360);
      const gpu = await ExcatWebGpuCompositor.create(surface);
      if (myGen !== this.gen) { gpu?.dispose(); return 'canvas2d' as const; }
      this.gpuSurface = gpu ? surface : null;
      this.gpu = gpu;
      this.backend = gpu ? 'webgpu' : 'canvas2d';
      if (gpu) {
        this.wireLostRecovery(gpu);
        if (this.displayCanvas) gpu.attachDisplayCanvas?.(this.displayCanvas);
        this.mpRunner.prewarm(gpu); this.trRunner.prewarm(gpu);
      }
      this.initPromise = null;
      return this.backend;
    })();
    return this.initPromise;
  }

  private resolveGpuSource(
    plan: FramePlan, layer: PlannedLayer, resolveSource: SourceFrameResolver, lod: 0 | 1 | 2, visited: Map<string, GpuTextureSourceRef>, rtScale: number
  ): CanvasImageSource | GpuTextureSourceRef | null {
    if (layer.mediaId?.startsWith(SUBCOMP_PREFIX) && plan.subPlans && this.gpu) {
      return this.subCache.renderSubcompTexture(
        this.gpu, this.mpRunner, this.trRunner, plan, `${layer.mediaId.slice(SUBCOMP_PREFIX.length)}@${layer.sourceTime}`, resolveSource, lod, 0, visited, rtScale
      );
    }
    return resolveSource(layer);
  }

  render(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, plan: FramePlan, resolveSource: SourceFrameResolver, extras?: RenderLayerExtras): void {
    if (!this.gpu || !this.gpuSurface || this.gpu.isDeviceLost) { this.overlayDirty = true; excatHardwareChannel.recordRenderPath('canvas2d'); renderFramePlanCanvas2D(ctx, plan, resolveSource, extras); return; }
    this.consecutiveLostCount = 0;
    const profile = getCoreExecutionProfile();
    const capLong = extras?.targetLongSide && extras.targetLongSide > 0 ? extras.targetLongSide : Math.round(Math.max(plan.width, plan.height) * profile.internalScale);
    const rtScale = Math.min(1, capLong / Math.max(1, Math.max(plan.width, plan.height)));
    const rtW = Math.max(160, Math.round((plan.width * rtScale) / 2) * 2);
    const rtH = Math.max(90, Math.round((plan.height * rtScale) / 2) * 2);
    const dstW = ctx.canvas?.width || plan.width;
    const dstH = ctx.canvas?.height || plan.height;
    this.subCache.beginFrame();
    this.gpu.encoder.beginFrame();
    const visitedSub = new Map<string, GpuTextureSourceRef>();
    if (canDirectPresentFrame(this.gpu, plan, extras)) {
      const dp = renderDirectPresentFrame(ctx, this.gpu, this.mpRunner, this.trRunner, (l) => this.resolveGpuSource(plan, l, resolveSource, profile.shaderLod, visitedSub, rtScale), resolveSource, plan, rtW, rtH, dstW, dstH, this.overlayDirty, extras);
      if (dp.handled) { this.overlayDirty = dp.overlayDirty; this.gpu.flushFrame(); excatHardwareChannel.recordFrameSubmits(this.gpu.encoder.totalFrameSubmits); return; }
      this.gpu.encoder.beginFrame();
    }
    this.overlayDirty = true;
    if (this.gpuSurface.width !== rtW) this.gpuSurface.width = rtW;
    if (this.gpuSurface.height !== rtH) this.gpuSurface.height = rtH;
    ctx.save(); ctx.clearRect(0, 0, dstW, dstH); ctx.fillStyle = plan.background || '#000000'; ctx.fillRect(0, 0, dstW, dstH);
    const seam = plan.activeTransition;
    let skipBId: string | null = null;
    const fmt = this.gpu.getCanvasFormat();

    for (const layer of plan.layers) {
      if (layer.clipId === skipBId || layer.transform.opacity <= 0.001) continue;
      if (seam && layer.clipId === seam.clipAId) {
        const layerB = plan.layers.find((x) => x.clipId === seam.clipBId);
        const srcA = this.resolveGpuSource(plan, layer, resolveSource, profile.shaderLod, visitedSub, rtScale);
        const srcB = layerB ? this.resolveGpuSource(plan, layerB, resolveSource, profile.shaderLod, visitedSub, rtScale) : null;
        if (layerB && srcA && srcB) {
          this.trRunner.renderTransition(this.gpu, this.mpRunner, seam, layer, layerB, srcA, srcB, rtW, rtH, profile.shaderLod, this.gpu.getSwapchainView(), fmt);
          this.gpu.flushFrame(); ctx.drawImage(this.gpuSurface, 0, 0, dstW, dstH); skipBId = layerB.clipId; continue;
        }
      }
      if (layer.kind === 'media') {
        const src = this.resolveGpuSource(plan, layer, resolveSource, profile.shaderLod, visitedSub, rtScale);
        if (!src) continue;
        const [srcW, srcH] = getGpuSourceDims(src, rtW, rtH);
        const mapped = planLayerGpuPasses(layer, rtW, rtH, srcW, srcH, profile.shaderLod);
        if (mapped.supported) {
          if (mapped.lutKey && mapped.lutAtlas) this.gpu.uploadLut17(mapped.lutKey, mapped.lutAtlas);
          if (mapped.curveLut256) this.gpu.uploadCurveLut1D(mapped.curveLut256);
          if (mapped.extraPasses.length === 0 && !('gpuTextureView' in src)) this.gpu.renderLayerUniforms(src, mapped.uniforms);
          else this.mpRunner.renderPasses(this.gpu, src, mapped.uniforms, mapped.extraPasses, rtW, rtH, profile.shaderLod === 2, this.gpu.getSwapchainView(), fmt);
          this.gpu.flushFrame();
          ctx.save(); ctx.globalCompositeOperation = COMPOSITE_MAP[layer.blend] ?? 'source-over'; ctx.drawImage(this.gpuSurface, 0, 0, dstW, dstH); ctx.restore();
          if (layer.bodyEffects.length > 0 && !('gpuTextureView' in src)) renderBodyEffectsOverlay(ctx, plan.width, plan.height, layer, src, extras);
          for (const pFx of layer.particleEffects) {
            renderNatureParticlesCanvas2D(ctx, plan.width, plan.height, Number(layer.tInClip) / 705_600_000, {
              effectId: pFx.effectId, density: Number(pFx.params.density ?? 40), speed: Number(pFx.params.speed ?? 50),
              particleSize: Number(pFx.params.particle_size ?? 35), windAngleDeg: Number(pFx.params.wind_angle ?? 10), densityScale: profile.particleScale,
            });
          }
          continue;
        }
      }
      renderSingleLayerCanvas2D(ctx, plan.width, plan.height, layer, resolveSource, extras);
    }
    this.gpu.flushFrame();
    excatHardwareChannel.recordFrameSubmits(this.gpu.encoder.totalFrameSubmits);
    ctx.restore();
  }

  getSubcompSlotCount(): number { return this.subCache.getSlotCount(); }

  dispose(): void {
    this.gen += 1; this.initPromise = null; this.backend = 'canvas2d';
    this.subCache.dispose(); this.gpu?.dispose(); this.gpu = null;
    this.displayCanvas = null; this.gpuSurface = null;
  }
}
