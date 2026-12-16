// SPDX-License-Identifier: MIT

import { excatHardwareChannel } from '../host/hardware-channel';
import type { GpuExtraPass } from './gpu-pass-planner';
import { EXCAT_OPTICS_KERNEL_WGSL } from './shaders/wgsl-optics-kernel';
import { EXCAT_STYLIZE_DISTORT_WGSL } from './shaders/wgsl-stylize-distort';
import type { ExcatWebGpuCompositor } from './webgpu-compositor';

/** Ping-pong GPUTexture pass chain executing stacked optics/stylize/mask/crop passes in VRAM. */
export class GpuMultipassRunner {
  private uniformBuf: unknown = null;

  prewarm(gpu: ExcatWebGpuCompositor): void {
    const fmts = [gpu.getCanvasFormat(), gpu.texPool.format];
    for (const fmt of fmts) {
      gpu.getOrCreatePipeline('mpOptics', EXCAT_OPTICS_KERNEL_WGSL, 'fs_optics_main', fmt);
      gpu.getOrCreatePipeline('mpStylize', EXCAT_STYLIZE_DISTORT_WGSL, 'fs_stylize_main', fmt);
    }
  }

  private ensureBuf(gpu: ExcatWebGpuCompositor): unknown {
    if (!this.uniformBuf) this.uniformBuf = gpu.getDevice().createBuffer({ size: 64, usage: 0x0040 | 0x0008 });
    return this.uniformBuf;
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
    recordPath = true
  ): void {
    const dev = gpu.getDevice();
    const samp = gpu.getSampler();
    if (extraPasses.length === 0) {
      if ('gpuTextureView' in source) {
        gpu.renderTextureToView(source.gpuTextureView, baseUniforms, finalTargetView, finalTargetFormat);
      } else {
        const m = gpu.renderBaseToView(source, baseUniforms, finalTargetView, finalTargetFormat);
        if (recordPath) excatHardwareChannel.recordRenderPath(m === 'external' ? 'webgpu-external-0copy' : 'webgpu-tex2d');
      }
      return;
    }

    const pair = gpu.texPool.ensureWorkPair(dev, width, height, preferHdr);
    const viewA = pair.rtA.createView();
    const viewB = pair.rtB.createView();
    if ('gpuTextureView' in source) {
      gpu.renderTextureToView(source.gpuTextureView, baseUniforms, viewA, pair.format);
    } else {
      gpu.renderBaseToView(source, baseUniforms, viewA, pair.format);
    }

    const uBuf = this.ensureBuf(gpu);
    let readFromA = true;
    for (let i = 0; i < extraPasses.length; i += 1) {
      const passSpec = extraPasses[i];
      const isLast = i === extraPasses.length - 1;
      const inView = readFromA ? viewA : viewB;
      const outView = isLast ? finalTargetView : readFromA ? viewB : viewA;
      const outFmt = isLast ? finalTargetFormat : pair.format;

      dev.queue.writeBuffer(uBuf, 0, passSpec.data as unknown as BufferSource);
      const isOptics = passSpec.shader === 'optics';
      const pipe = isOptics
        ? gpu.getOrCreatePipeline('mpOptics', EXCAT_OPTICS_KERNEL_WGSL, 'fs_optics_main', outFmt)
        : gpu.getOrCreatePipeline('mpStylize', EXCAT_STYLIZE_DISTORT_WGSL, 'fs_stylize_main', outFmt);
      const entries = isOptics
        ? [{ binding: 0, resource: samp }, { binding: 1, resource: inView }, { binding: 2, resource: { buffer: uBuf } }]
        : [{ binding: 0, resource: samp }, { binding: 1, resource: inView }, { binding: 2, resource: gpu.getCurveView() }, { binding: 3, resource: { buffer: uBuf } }];
      const bg = dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries });
      gpu.submitPassToView(pipe, bg, outView);
      if (!isLast) readFromA = !readFromA;
    }
    if (recordPath) excatHardwareChannel.recordRenderPath('webgpu-multipass');
  }
}
