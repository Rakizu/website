// SPDX-License-Identifier: MIT

import { excatHardwareChannel } from '../host/hardware-channel';
import { CachedBindGroupMap } from './gpu-frame-encoder';
import { planLayerGpuPasses } from './gpu-pass-planner';
import { GpuMultipassRunner } from './gpu-multipass-runner';
import type { ActiveSeamTransition } from './dual-clip-transition-cpu';
import type { PlannedLayer } from './frame-planner';
import { EXCAT_TRANS_GEOM_3D_WGSL } from './shaders/wgsl-trans-geom-3d';
import { EXCAT_TRANS_OPTICS_MOTION_WGSL } from './shaders/wgsl-trans-optics-motion';
import { resolveTransitionShaderSpec } from './transition-shader-spec';
import type { ExcatWebGpuCompositor, FinalPassTargetOpts } from './webgpu-compositor';

export { resolveTransitionShaderSpec, type TransitionShaderSpec } from './transition-shader-spec';

const TR_UNIFORM_SCRATCH = new Float32Array(12);

function srcDims(src: CanvasImageSource | { readonly width: number; readonly height: number }, fw: number, fh: number): [number, number] {
  const s = src as { videoWidth?: number; naturalWidth?: number; width?: number; videoHeight?: number; naturalHeight?: number; height?: number };
  return [s.videoWidth || s.naturalWidth || (typeof s.width === 'number' ? s.width : fw), s.videoHeight || s.naturalHeight || (typeof s.height === 'number' ? s.height : fh)];
}

export class GpuTransitionRunner {
  private readonly bgCache = new CachedBindGroupMap();

  prewarm(gpu: ExcatWebGpuCompositor): void {
    const fmt = gpu.getCanvasFormat();
    gpu.getOrCreatePipeline('trOptics', EXCAT_TRANS_OPTICS_MOTION_WGSL, 'fs_trans_optics', fmt);
    gpu.getOrCreatePipeline('trGeom3d', EXCAT_TRANS_GEOM_3D_WGSL, 'fs_trans_geom3d', fmt);
    this.bgCache.clear(gpu);
  }

  renderTransition(
    gpu: ExcatWebGpuCompositor,
    mpRunner: GpuMultipassRunner,
    seam: ActiveSeamTransition,
    layerA: PlannedLayer,
    layerB: PlannedLayer,
    srcA: CanvasImageSource | { readonly gpuTextureView: unknown; readonly width: number; readonly height: number },
    srcB: CanvasImageSource | { readonly gpuTextureView: unknown; readonly width: number; readonly height: number },
    width: number,
    height: number,
    lod: 0 | 1 | 2,
    finalTargetView: unknown,
    finalTargetFormat: string,
    finalPassOpts?: FinalPassTargetOpts
  ): void {
    const dev = gpu.getDevice();
    const pair = gpu.texPool.ensureTransitionPair(dev, width, height, lod === 2);
    const strip = (l: PlannedLayer): PlannedLayer => ({ ...l, wipeLeft: 0, dipAmount: 0, dipColor: null, transform: { ...l.transform, opacity: 1, x: 0, y: 0, rotation: 0 } });
    const [wA, hA] = srcDims(srcA, width, height);
    const [wB, hB] = srcDims(srcB, width, height);
    const pA = planLayerGpuPasses(strip(layerA), width, height, wA, hA, lod);
    const pB = planLayerGpuPasses(strip(layerB), width, height, wB, hB, lod);
    if (pA.lutKey && pA.lutAtlas) gpu.uploadLut17(pA.lutKey, pA.lutAtlas);
    if (pA.curveLut256) gpu.uploadCurveLut1D(pA.curveLut256);
    mpRunner.renderPasses(gpu, srcA, pA.uniforms, pA.extraPasses, width, height, lod === 2, pair.viewA, pair.format, false);
    if (pB.lutKey && pB.lutAtlas) gpu.uploadLut17(pB.lutKey, pB.lutAtlas);
    if (pB.curveLut256) gpu.uploadCurveLut1D(pB.curveLut256);
    mpRunner.renderPasses(gpu, srcB, pB.uniforms, pB.extraPasses, width, height, lod === 2, pair.viewB, pair.format, false);

    const spec = resolveTransitionShaderSpec(seam.effectId, seam.params);
    const p = Math.max(0, Math.min(1, seam.progress));
    const e = p * p * (3 - 2 * p);
    TR_UNIFORM_SCRATCH[0] = spec.mode; TR_UNIFORM_SCRATCH[1] = p; TR_UNIFORM_SCRATCH[2] = e;
    TR_UNIFORM_SCRATCH[3] = width / Math.max(1, height);
    TR_UNIFORM_SCRATCH[4] = spec.p0; TR_UNIFORM_SCRATCH[5] = spec.p1; TR_UNIFORM_SCRATCH[6] = spec.p2; TR_UNIFORM_SCRATCH[7] = spec.p3;
    TR_UNIFORM_SCRATCH[8] = lod;
    const uBuf = gpu.encoder.allocUniformBuffer(TR_UNIFORM_SCRATCH);

    const blendMode = finalPassOpts?.blendMode ?? 'none';
    const pipe = spec.family === 'optics'
      ? gpu.getOrCreatePipeline('trOptics', EXCAT_TRANS_OPTICS_MOTION_WGSL, 'fs_trans_optics', finalTargetFormat, blendMode)
      : gpu.getOrCreatePipeline('trGeom3d', EXCAT_TRANS_GEOM_3D_WGSL, 'fs_trans_geom3d', finalTargetFormat, blendMode);
    const bg = this.bgCache.getOrCreate(gpu, gpu.texPool.currentGeneration, `${spec.family}:${finalTargetFormat}:${blendMode}`, uBuf, () => dev.createBindGroup({
      layout: pipe.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: gpu.getSampler() }, { binding: 1, resource: pair.viewA }, { binding: 2, resource: pair.viewB }, { binding: 3, resource: { buffer: uBuf } }],
    }));
    gpu.encodePassToView(pipe, bg, finalTargetView, { loadOp: finalPassOpts?.loadOp, clearColor: finalPassOpts?.clearColor });
    excatHardwareChannel.recordRenderPath('webgpu-transition');
  }
}
