// SPDX-License-Identifier: MIT

import { excatHardwareChannel } from '../host/hardware-channel';
import { CachedBindGroupMap, GpuFrameEncoder, type EncodePassOpts } from './gpu-frame-encoder';
import { GpuTexturePool } from './gpu-texture-pool';
import { buildPipelineColorTarget, type GpuBlendMode, type GpuCanvasContextLike, type GpuClearColorLike, type GpuDeviceLike, type GpuPipelineLike, type GpuTextureLike } from './gpu-types';
import { attachDisplayCanvasState, bootWebGpuResources, type DisplaySwapchainState, getOrCreateCachedPipeline, isExternalVideoSource, resolveDisplaySwapchainView } from './webgpu-init';
import { EXCAT_FX_EXTERNAL_WGSL } from './wgsl-external-shader';
import { EXCAT_FX_LAYER_WGSL } from './wgsl-fx-shader';

export interface FinalPassTargetOpts {
  readonly loadOp?: 'clear' | 'load';
  readonly clearColor?: GpuClearColorLike;
  readonly blendMode?: GpuBlendMode;
}

export class ExcatWebGpuCompositor {
  private sourceTex: GpuTextureLike | null = null;
  private sourceView: unknown = null;
  private readonly tex2dBgCache = new Map<string, WeakMap<object, unknown>>();
  private readonly viewBgCache = new CachedBindGroupMap();
  private curveTex: GpuTextureLike | null = null;
  private curveView: unknown = null;
  private readonly lutView: unknown;
  private sourceSize: [number, number] = [0, 0];
  private lastLutKey = '';
  private lost = false;
  private disposedByOwner = false;
  private onLostCallback: (() => void) | null = null;
  private readonly targetPipelines = new Map<string, GpuPipelineLike>();
  private readonly shaderModules = new Map<string, unknown>();
  private readonly display: DisplaySwapchainState = { canvas: null, context: null, configured: false };
  readonly texPool: GpuTexturePool;
  readonly encoder: GpuFrameEncoder;

  private constructor(
    private readonly device: GpuDeviceLike, private readonly context: GpuCanvasContextLike,
    pipeline: GpuPipelineLike, private readonly externalPipeline: GpuPipelineLike | null,
    private readonly sampler: unknown,
    private readonly lutTexture: GpuTextureLike, supportsRgba16Float = false, private readonly canvasFormat = 'bgra8unorm'
  ) {
    this.lutView = lutTexture.createView();
    this.texPool = new GpuTexturePool(supportsRgba16Float);
    this.encoder = new GpuFrameEncoder(device);
    this.targetPipelines.set(`base2d:${canvasFormat}:none`, pipeline);
    if (externalPipeline) this.targetPipelines.set(`baseExt:${canvasFormat}:none`, externalPipeline);
    const markLost = () => {
      if (this.disposedByOwner || this.lost) return;
      this.lost = true; this.texPool.destroyAll(); this.encoder.dispose(); this.onLostCallback?.();
    };
    void this.device.lost?.then?.(markLost);
    void this.device.destroyed?.then?.(markLost);
  }

  get isDeviceLost(): boolean { return this.lost; }
  setOnLost(cb: (() => void) | null): void { this.onLostCallback = cb; }
  getDevice(): GpuDeviceLike { return this.device; }
  getCanvasFormat(): string { return this.canvasFormat; }
  getSampler(): unknown { return this.sampler; }
  getLutTexture(): GpuTextureLike { return this.lutTexture; }
  getLutView(): unknown { return this.lutView; }
  getCurveTexture(): GpuTextureLike | null { return this.curveTex; }
  getSwapchainView(): unknown { return this.context.getCurrentTexture().createView(); }
  attachDisplayCanvas(canvas: HTMLCanvasElement | null, testCtx?: GpuCanvasContextLike): void { attachDisplayCanvasState(this.display, canvas, testCtx); }
  hasDisplayCanvas(): boolean { return Boolean(this.display.context && !this.lost); }
  getDisplaySwapchainView(w: number, h: number): unknown { return resolveDisplaySwapchainView(this.display, this.device, this.canvasFormat, w, h); }
  flushFrame(): number { return this.encoder.flush(); }

  getCurveView(): unknown {
    if (!this.curveTex) {
      this.curveTex = this.device.createTexture({ size: [256, 1], format: 'rgba8unorm', usage: 0x0004 | 0x0002 });
      const ident = new Uint8Array(256 * 4);
      for (let i = 0; i < 256; i += 1) { ident[i * 4] = i; ident[i * 4 + 1] = i; ident[i * 4 + 2] = i; ident[i * 4 + 3] = 255; }
      this.device.queue.writeTexture({ texture: this.curveTex }, ident as unknown as BufferSource, { bytesPerRow: 256 * 4, rowsPerImage: 1 }, [256, 1]);
      this.curveView = this.curveTex.createView();
    }
    return this.curveView;
  }

  static isAvailable(): boolean { return typeof navigator !== 'undefined' && 'gpu' in navigator; }

  static createForTest(device: GpuDeviceLike, context: GpuCanvasContextLike, format = 'bgra8unorm', supportsF16 = false): ExcatWebGpuCompositor {
    const p = device.createRenderPipeline({ layout: 'auto', vertex: { module: {}, entryPoint: 'vs_main' }, fragment: { module: {}, entryPoint: 'fs_fx_main', targets: [buildPipelineColorTarget(format)] } });
    const ep = typeof device.importExternalTexture === 'function' ? device.createRenderPipeline({ layout: 'auto', vertex: { module: {}, entryPoint: 'vs_main' }, fragment: { module: {}, entryPoint: 'fs_fx_main', targets: [buildPipelineColorTarget(format)] } }) : null;
    return new ExcatWebGpuCompositor(device, context, p, ep, device.createSampler({ magFilter: 'linear', minFilter: 'linear' }), device.createTexture({ size: [289, 17], format: 'rgba8unorm', usage: 0x06 }), supportsF16, format);
  }

  static async create(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<ExcatWebGpuCompositor | null> { const r = await bootWebGpuResources(canvas); return r ? new ExcatWebGpuCompositor(r.device, r.context, r.pipeline, r.externalPipeline, r.sampler, r.lutTexture, r.supportsRgba16Float, r.canvasFormat) : null; }
  getOrCreatePipeline(key: string, wgslCode: string, fsEntry: string, targetFormat: string, blendMode: GpuBlendMode = 'none'): GpuPipelineLike { return getOrCreateCachedPipeline(this.device, this.targetPipelines, this.shaderModules, key, wgslCode, fsEntry, targetFormat, blendMode); }

  uploadCurveLut1D(curve256: Uint8Array): void {
    if (this.lost) return;
    const rgba = this.encoder.packChangedCurveRgba(curve256);
    if (!rgba) return;
    this.getCurveView();
    this.encoder.beforeWrite(this.curveTex);
    this.device.queue.writeTexture({ texture: this.curveTex! }, rgba as unknown as BufferSource, { bytesPerRow: 256 * 4, rowsPerImage: 1 }, [256, 1]);
  }

  uploadLut17(key: string, rgbaAtlas: Uint8Array): void {
    if (this.lastLutKey === key || rgbaAtlas.byteLength !== 289 * 17 * 4) return;
    this.encoder.beforeWrite(this.lutTexture);
    this.device.queue.writeTexture({ texture: this.lutTexture }, rgbaAtlas as unknown as BufferSource, { bytesPerRow: 289 * 4, rowsPerImage: 17 }, [289, 17]);
    this.lastLutKey = key;
  }

  encodePassToView(pipe: GpuPipelineLike | null, bindGroup: unknown, targetView: unknown, opts?: EncodePassOpts): void {
    this.encoder.encodePass(pipe, bindGroup, targetView, opts);
  }

  submitPassToView(pipe: GpuPipelineLike, bindGroup: unknown, targetView: unknown): void {
    this.encoder.encodePass(pipe, bindGroup, targetView);
    this.encoder.flush();
  }

  renderBaseToView(source: CanvasImageSource, uniforms: Float32Array, targetView: unknown, targetFormat: string, passOpts?: FinalPassTargetOpts): 'external' | 'tex2d' {
    const blendMode = passOpts?.blendMode ?? 'none';
    if (this.externalPipeline && typeof this.device.importExternalTexture === 'function' && isExternalVideoSource(source)) {
      try {
        const uBuf = this.encoder.allocUniformBuffer(uniforms);
        const extPipe = this.getOrCreatePipeline('baseExt', EXCAT_FX_EXTERNAL_WGSL, 'fs_fx_main', targetFormat, blendMode);
        const bg = this.device.createBindGroup({ layout: extPipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: this.sampler }, { binding: 1, resource: this.device.importExternalTexture({ source }) }, { binding: 2, resource: this.lutView }, { binding: 3, resource: { buffer: uBuf } }] });
        this.encoder.encodePass(extPipe, bg, targetView, { loadOp: passOpts?.loadOp, clearColor: passOpts?.clearColor, readDeps: [this.lutTexture] });
        return 'external';
      } catch { /* fallback tex2d */ }
    }
    const s = source as { videoWidth?: number; naturalWidth?: number; width?: number; videoHeight?: number; naturalHeight?: number; height?: number };
    const w = Math.max(1, s.videoWidth || s.naturalWidth || (typeof s.width === 'number' ? s.width : 1));
    const h = Math.max(1, s.videoHeight || s.naturalHeight || (typeof s.height === 'number' ? s.height : 1));
    const pipe = this.getOrCreatePipeline('base2d', EXCAT_FX_LAYER_WGSL, 'fs_fx_main', targetFormat, blendMode);
    if (!this.sourceTex || this.sourceSize[0] !== w || this.sourceSize[1] !== h) {
      this.encoder.beforeWrite(this.sourceTex);
      this.sourceTex?.destroy?.();
      this.sourceTex = this.device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: 0x0004 | 0x0002 | 0x0010 });
      this.sourceView = this.sourceTex.createView();
      this.sourceSize = [w, h];
      this.tex2dBgCache.clear();
    } else {
      this.encoder.beforeWrite(this.sourceTex);
    }
    this.device.queue.copyExternalImageToTexture({ source }, { texture: this.sourceTex }, [w, h]);
    const uBuf = this.encoder.allocUniformBuffer(uniforms);
    const cacheKey = `${targetFormat}:${blendMode}`;
    let fmtMap = this.tex2dBgCache.get(cacheKey);
    if (!fmtMap) { fmtMap = new WeakMap(); this.tex2dBgCache.set(cacheKey, fmtMap); }
    let bg = fmtMap.get(uBuf as object);
    if (!bg) {
      bg = this.device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: this.sampler }, { binding: 1, resource: this.sourceView }, { binding: 2, resource: this.lutView }, { binding: 3, resource: { buffer: uBuf } }] });
      fmtMap.set(uBuf as object, bg);
    }
    this.encoder.encodePass(pipe, bg, targetView, { loadOp: passOpts?.loadOp, clearColor: passOpts?.clearColor, readDeps: [this.sourceTex, this.lutTexture] });
    return 'tex2d';
  }

  renderTextureToView(texView: unknown, uniforms: Float32Array, targetView: unknown, targetFormat: string, passOpts?: FinalPassTargetOpts): void {
    const uBuf = this.encoder.allocUniformBuffer(uniforms), blend = passOpts?.blendMode ?? 'none';
    const pipe = this.getOrCreatePipeline('base2d', EXCAT_FX_LAYER_WGSL, 'fs_fx_main', targetFormat, blend);
    const mkBg = () => this.device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: this.sampler }, { binding: 1, resource: texView }, { binding: 2, resource: this.lutView }, { binding: 3, resource: { buffer: uBuf } }] });
    const bg = typeof texView === 'object' && texView !== null ? this.viewBgCache.getOrCreateForView(texView, `${targetFormat}:${blend}`, uBuf, mkBg) : mkBg();
    this.encoder.encodePass(pipe, bg, targetView, { loadOp: passOpts?.loadOp, clearColor: passOpts?.clearColor, readDeps: [this.lutTexture] });
  }

  renderLayerUniforms(source: CanvasImageSource, uniforms: Float32Array): void {
    const path = this.renderBaseToView(source, uniforms, this.getSwapchainView(), this.canvasFormat) === 'external' ? 'webgpu-external-0copy' : 'webgpu-tex2d';
    excatHardwareChannel.recordRenderPath(path);
  }

  dispose(): void {
    this.disposedByOwner = true; this.onLostCallback = null; this.tex2dBgCache.clear(); this.display.context = null; this.display.canvas = null; this.display.configured = false;
    this.texPool.destroyAll(); this.encoder.dispose(); this.targetPipelines.clear(); this.shaderModules.clear();
    this.sourceTex?.destroy?.(); this.curveTex?.destroy?.(); this.lutTexture.destroy?.(); this.device.destroy?.();
  }
}
