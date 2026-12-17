// SPDX-License-Identifier: MIT

import { excatHardwareChannel } from '../host/hardware-channel';
import { CachedBindGroupMap } from './gpu-frame-encoder';
import type { GpuExtraPass } from './gpu-pass-planner';
import { EXCAT_OPTICS_KERNEL_WGSL } from './shaders/wgsl-optics-kernel';
import { EXCAT_STYLIZE_DISTORT_WGSL } from './shaders/wgsl-stylize-distort';
import type { ExcatWebGpuCompositor, FinalPassTargetOpts } from './webgpu-compositor';

/** Ping-pong GPUTexture pass chain executing stacked optics/stylize/mask/crop passes with cached BindGroups. */
export class GpuMultipassRunner {
  private readonly bgCache = new CachedBindGroupMap();

  prewarm(gpu: ExcatWebGpuCompositor): void {
    const fmts = [gpu.getCanvasFormat(), gpu.texPool.format];
    for (const fmt of fmts) {
      gpu.getOrCreatePipeline('mpOptics', EXCAT_OPTICS_KERNEL_WGSL, 'fs_optics_main', fmt);
      gpu.getOrCreatePipeline('mpStylize', EXCAT_STYLIZE_DISTORT_WGSL, 'fs_stylize_main', fmt);
    }
    this.bgCache.clear(gpu);
  }

  renderPasses(
    gpu: ExcatWebGpuCompositor,
    source: CanvasImageSource | { readonly gpuTextureView: unknown; readonly width: number; readonly height: number },
    baseUniforms: Float32Array,
    extraPasses: readonly GpuExtraPass[],
    width: number,
    height: number,
    preferHdr: boolean,
    finalTargetView: unknown,
    finalTargetFormat: string,
    recordPath = true,
    finalPassOpts?: FinalPassTargetOpts
  ): void {
    const dev = gpu.getDevice();
    const samp = gpu.getSampler();
    if (extraPasses.length === 0) {
      if ('gpuTextureView' in source) gpu.renderTextureToView(source.gpuTextureView, baseUniforms, finalTargetView, finalTargetFormat, finalPassOpts);
      else {
        const m = gpu.renderBaseToView(source, baseUniforms, finalTargetView, finalTargetFormat, finalPassOpts);
        if (recordPath) excatHardwareChannel.recordRenderPath(m === 'external' ? 'webgpu-external-0copy' : 'webgpu-tex2d');
      }
      return;
    }

    const pair = gpu.texPool.ensureWorkPair(dev, width, height, preferHdr);
    if ('gpuTextureView' in source) gpu.renderTextureToView(source.gpuTextureView, baseUniforms, pair.viewA, pair.format);
    else gpu.renderBaseToView(source, baseUniforms, pair.viewA, pair.format);

    let readFromA = true;
    for (let i = 0; i < extraPasses.length; i += 1) {
      const passSpec = extraPasses[i];
      const isLast = i === extraPasses.length - 1;
      const inView = readFromA ? pair.viewA : pair.viewB;
      const outView = isLast ? finalTargetView : readFromA ? pair.viewB : pair.viewA;
      const outFmt = isLast ? finalTargetFormat : pair.format;
      const blendMode = isLast ? (finalPassOpts?.blendMode ?? 'none') : 'none';

      const uBuf = gpu.encoder.allocUniformBuffer(passSpec.data);
      const isOptics = passSpec.shader === 'optics';
      const pipeKey = isOptics ? 'mpOptics' : 'mpStylize';
      const pipe = isOptics
        ? gpu.getOrCreatePipeline('mpOptics', EXCAT_OPTICS_KERNEL_WGSL, 'fs_optics_main', outFmt, blendMode)
        : gpu.getOrCreatePipeline('mpStylize', EXCAT_STYLIZE_DISTORT_WGSL, 'fs_stylize_main', outFmt, blendMode);
      const curveView = isOptics ? null : gpu.getCurveView();
      const cacheKey = `${pipeKey}:${outFmt}:${blendMode}:${readFromA ? 'A' : 'B'}`;
      const bg = this.bgCache.getOrCreate(gpu, gpu.texPool.currentGeneration, cacheKey, uBuf, () => dev.createBindGroup({
        layout: pipe.getBindGroupLayout(0),
        entries: isOptics
          ? [{ binding: 0, resource: samp }, { binding: 1, resource: inView }, { binding: 2, resource: { buffer: uBuf } }]
          : [{ binding: 0, resource: samp }, { binding: 1, resource: inView }, { binding: 2, resource: curveView }, { binding: 3, resource: { buffer: uBuf } }],
      }));
      gpu.encodePassToView(pipe, bg, outView, {
        loadOp: isLast ? finalPassOpts?.loadOp : undefined,
        clearColor: isLast ? finalPassOpts?.clearColor : undefined,
        readDeps: isOptics ? undefined : [gpu.getCurveTexture()],
      });
      if (!isLast) readFromA = !readFromA;
    }
    if (recordPath) excatHardwareChannel.recordRenderPath('webgpu-multipass');
  }
}
