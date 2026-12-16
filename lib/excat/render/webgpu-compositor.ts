// SPDX-License-Identifier: MIT

import { excatHardwareChannel } from '../host/hardware-channel';
import { GpuTexturePool } from './gpu-texture-pool';
import type { GpuCanvasContextLike, GpuDeviceLike, GpuPipelineLike, GpuTextureLike } from './gpu-types';
import { EXCAT_FX_EXTERNAL_WGSL } from './wgsl-external-shader';
import { EXCAT_FX_LAYER_WGSL } from './wgsl-fx-shader';

function isExternalVideoSource(source: CanvasImageSource): boolean {
  const s = source as { __isExternalVideo?: boolean; readyState?: number; videoWidth?: number; codedWidth?: number };
  if (s.__isExternalVideo) return (s.readyState ?? 4) >= 2 && (s.videoWidth ?? 1) > 0;
  if (typeof HTMLVideoElement !== 'undefined' && source instanceof HTMLVideoElement) return source.readyState >= 2 && source.videoWidth > 0 && source.videoHeight > 0;
  if (typeof VideoFrame !== 'undefined' && source instanceof VideoFrame) return source.codedWidth > 0 && source.codedHeight > 0;
  return false;
}

export class ExcatWebGpuCompositor {
  private sourceTex: GpuTextureLike | null = null;
  private cachedTex2dBindGroup: unknown = null;
  private curveTex: GpuTextureLike | null = null;
  private curveView: unknown = null;
  private readonly lutView: unknown;
  private sourceSize: [number, number] = [0, 0];
  private lastLutKey = '';
  private lost = false;
  private readonly targetPipelines = new Map<string, GpuPipelineLike>();
  private readonly shaderModules = new Map<string, unknown>();
  readonly texPool: GpuTexturePool;

  private constructor(
    private readonly device: GpuDeviceLike, private readonly context: GpuCanvasContextLike,
    private readonly pipeline: GpuPipelineLike, private readonly externalPipeline: GpuPipelineLike | null,
    private readonly sampler: unknown, private readonly uniformBuffer: unknown,
    private readonly lutTexture: GpuTextureLike, supportsRgba16Float = false, private readonly canvasFormat = 'bgra8unorm'
  ) {
    this.lutView = lutTexture.createView();
    this.texPool = new GpuTexturePool(supportsRgba16Float);
    this.targetPipelines.set(`base2d:${canvasFormat}`, pipeline);
    if (externalPipeline) this.targetPipelines.set(`baseExt:${canvasFormat}`, externalPipeline);
    void this.device.destroyed?.then?.(() => { this.lost = true; this.texPool.destroyAll(); });
  }

  get isDeviceLost(): boolean { return this.lost; }
  getDevice(): GpuDeviceLike { return this.device; }
  getCanvasFormat(): string { return this.canvasFormat; }
  getSampler(): unknown { return this.sampler; }
  getLutView(): unknown { return this.lutView; }
  getSwapchainView(): unknown { return this.context.getCurrentTexture().createView(); }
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
    const p = device.createRenderPipeline({ layout: 'auto', vertex: { module: {}, entryPoint: 'vs_main' }, fragment: { module: {}, entryPoint: 'fs_fx_main', targets: [{ format }] } });
    const ep = typeof device.importExternalTexture === 'function' ? device.createRenderPipeline({ layout: 'auto', vertex: { module: {}, entryPoint: 'vs_main' }, fragment: { module: {}, entryPoint: 'fs_fx_main', targets: [{ format }] } }) : null;
    return new ExcatWebGpuCompositor(device, context, p, ep, device.createSampler({ magFilter: 'linear', minFilter: 'linear' }), device.createBuffer({ size: 96, usage: 0x48 }), device.createTexture({ size: [289, 17], format: 'rgba8unorm', usage: 0x06 }), supportsF16, format);
  }

  static async create(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<ExcatWebGpuCompositor | null> {
    if (!ExcatWebGpuCompositor.isAvailable()) return null;
    try {
      const navGpu = (navigator as unknown as { gpu: { requestAdapter(): Promise<{ requestDevice(): Promise<GpuDeviceLike>; features?: Set<string> } | null>; getPreferredCanvasFormat(): string } }).gpu;
      const adapter = await navGpu.requestAdapter();
      if (!adapter) return null;
      const supportsF16 = Boolean(adapter.features?.has?.('shader-f16'));
      const device = await adapter.requestDevice();
      const context = canvas.getContext('webgpu') as unknown as GpuCanvasContextLike | null;
      if (!context) return null;
      const format = navGpu.getPreferredCanvasFormat();
      context.configure({ device, format, alphaMode: 'premultiplied' });
      const sh = device.createShaderModule({ code: EXCAT_FX_LAYER_WGSL });
      const pipe = device.createRenderPipeline({ layout: 'auto', vertex: { module: sh, entryPoint: 'vs_main' }, fragment: { module: sh, entryPoint: 'fs_fx_main', targets: [{ format }] }, primitive: { topology: 'triangle-strip' } });
      let extPipe: GpuPipelineLike | null = null;
      if (typeof device.importExternalTexture === 'function') {
        try {
          const esh = device.createShaderModule({ code: EXCAT_FX_EXTERNAL_WGSL });
          extPipe = device.createRenderPipeline({ layout: 'auto', vertex: { module: esh, entryPoint: 'vs_main' }, fragment: { module: esh, entryPoint: 'fs_fx_main', targets: [{ format }] }, primitive: { topology: 'triangle-strip' } });
        } catch { extPipe = null; }
      }
      const samp = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
      const uBuf = device.createBuffer({ size: 96, usage: 0x0040 | 0x0008 });
      const lut = device.createTexture({ size: [289, 17], format: 'rgba8unorm', usage: 0x0004 | 0x0002 });
      return new ExcatWebGpuCompositor(device, context, pipe, extPipe, samp, uBuf, lut, supportsF16, format);
    } catch { return null; }
  }

  getOrCreatePipeline(key: string, wgslCode: string, fsEntry: string, targetFormat: string): GpuPipelineLike {
    const cacheKey = `${key}:${targetFormat}`;
    const hit = this.targetPipelines.get(cacheKey);
    if (hit) return hit;
    let mod = this.shaderModules.get(key);
    if (!mod) { mod = this.device.createShaderModule({ code: wgslCode }); this.shaderModules.set(key, mod); }
    const pipe = this.device.createRenderPipeline({ layout: 'auto', vertex: { module: mod, entryPoint: 'vs_main' }, fragment: { module: mod, entryPoint: fsEntry, targets: [{ format: targetFormat }] }, primitive: { topology: 'triangle-strip' } });
    this.targetPipelines.set(cacheKey, pipe);
    return pipe;
  }

  uploadCurveLut1D(curve256: Uint8Array): void {
    if (this.lost || curve256.byteLength !== 256) return;
    this.getCurveView();
    const rgba = new Uint8Array(256 * 4);
    for (let i = 0; i < 256; i += 1) { rgba[i * 4] = curve256[i]; rgba[i * 4 + 1] = curve256[i]; rgba[i * 4 + 2] = curve256[i]; rgba[i * 4 + 3] = 255; }
    this.device.queue.writeTexture({ texture: this.curveTex! }, rgba as unknown as BufferSource, { bytesPerRow: 256 * 4, rowsPerImage: 1 }, [256, 1]);
  }

  uploadLut17(key: string, rgbaAtlas: Uint8Array): void {
    if (this.lastLutKey === key || rgbaAtlas.byteLength !== 289 * 17 * 4) return;
    this.device.queue.writeTexture({ texture: this.lutTexture }, rgbaAtlas as unknown as BufferSource, { bytesPerRow: 289 * 4, rowsPerImage: 17 }, [289, 17]);
    this.lastLutKey = key;
  }

  submitPassToView(pipe: GpuPipelineLike, bindGroup: unknown, targetView: unknown): void {
    const enc = this.device.createCommandEncoder();
    const pass = enc.beginRenderPass({ colorAttachments: [{ view: targetView, loadOp: 'clear', clearValue: { r: 0, g: 0, b: 0, a: 0 }, storeOp: 'store' }] });
    pass.setPipeline(pipe); pass.setBindGroup(0, bindGroup); pass.draw(4); pass.end();
    this.device.queue.submit([enc.finish()]);
  }

  renderBaseToView(source: CanvasImageSource, uniforms: Float32Array, targetView: unknown, targetFormat: string): 'external' | 'tex2d' {
    this.device.queue.writeBuffer(this.uniformBuffer, 0, uniforms as unknown as BufferSource);
    if (this.externalPipeline && typeof this.device.importExternalTexture === 'function' && isExternalVideoSource(source)) {
      try {
        const extPipe = this.getOrCreatePipeline('baseExt', EXCAT_FX_EXTERNAL_WGSL, 'fs_fx_main', targetFormat);
        const bg = this.device.createBindGroup({ layout: extPipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: this.sampler }, { binding: 1, resource: this.device.importExternalTexture({ source }) }, { binding: 2, resource: this.lutView }, { binding: 3, resource: { buffer: this.uniformBuffer } }] });
        this.submitPassToView(extPipe, bg, targetView);
        return 'external';
      } catch { /* fallback tex2d */ }
    }
    const s = source as { videoWidth?: number; naturalWidth?: number; width?: number; videoHeight?: number; naturalHeight?: number; height?: number };
    const w = Math.max(1, s.videoWidth || s.naturalWidth || (typeof s.width === 'number' ? s.width : 1));
    const h = Math.max(1, s.videoHeight || s.naturalHeight || (typeof s.height === 'number' ? s.height : 1));
    const pipe = this.getOrCreatePipeline('base2d', EXCAT_FX_LAYER_WGSL, 'fs_fx_main', targetFormat);
    const sameSwap = targetFormat === this.canvasFormat;
    if (!this.sourceTex || this.sourceSize[0] !== w || this.sourceSize[1] !== h) {
      this.sourceTex?.destroy?.();
      this.sourceTex = this.device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: 0x0004 | 0x0002 | 0x0010 });
      this.sourceSize = [w, h];
      this.cachedTex2dBindGroup = sameSwap ? this.device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: this.sampler }, { binding: 1, resource: this.sourceTex.createView() }, { binding: 2, resource: this.lutView }, { binding: 3, resource: { buffer: this.uniformBuffer } }] }) : null;
    }
    this.device.queue.copyExternalImageToTexture({ source }, { texture: this.sourceTex }, [w, h]);
    const bg = (sameSwap && this.cachedTex2dBindGroup) ? this.cachedTex2dBindGroup : this.device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: this.sampler }, { binding: 1, resource: this.sourceTex.createView() }, { binding: 2, resource: this.lutView }, { binding: 3, resource: { buffer: this.uniformBuffer } }] });
    this.submitPassToView(pipe, bg, targetView);
    return 'tex2d';
  }

  renderTextureToView(texView: unknown, uniforms: Float32Array, targetView: unknown, targetFormat: string): void {
    this.device.queue.writeBuffer(this.uniformBuffer, 0, uniforms as unknown as BufferSource);
    const pipe = this.getOrCreatePipeline('base2d', EXCAT_FX_LAYER_WGSL, 'fs_fx_main', targetFormat);
    const bg = this.device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: this.sampler }, { binding: 1, resource: texView }, { binding: 2, resource: this.lutView }, { binding: 3, resource: { buffer: this.uniformBuffer } }] });
    this.submitPassToView(pipe, bg, targetView);
  }

  renderLayerUniforms(source: CanvasImageSource, uniforms: Float32Array): void {
    excatHardwareChannel.recordRenderPath(this.renderBaseToView(source, uniforms, this.getSwapchainView(), this.canvasFormat) === 'external' ? 'webgpu-external-0copy' : 'webgpu-tex2d');
  }

  dispose(): void {
    this.texPool.destroyAll(); this.targetPipelines.clear(); this.shaderModules.clear(); this.cachedTex2dBindGroup = null;
    this.sourceTex?.destroy?.(); this.curveTex?.destroy?.(); this.lutTexture.destroy?.(); this.device.destroy?.();
  }
}
