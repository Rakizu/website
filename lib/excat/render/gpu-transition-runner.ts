// SPDX-License-Identifier: MIT

import { excatHardwareChannel } from '../host/hardware-channel';
import { planLayerGpuPasses } from './gpu-pass-planner';
import { GpuMultipassRunner } from './gpu-multipass-runner';
import type { ActiveSeamTransition } from './dual-clip-transition-cpu';
import type { PlannedLayer } from './frame-planner';
import { EXCAT_TRANS_GEOM_3D_WGSL } from './shaders/wgsl-trans-geom-3d';
import { EXCAT_TRANS_OPTICS_MOTION_WGSL } from './shaders/wgsl-trans-optics-motion';
import type { ExcatWebGpuCompositor } from './webgpu-compositor';

export interface TransitionShaderSpec {
  readonly family: 'optics' | 'geom3d';
  readonly mode: number;
  readonly p0: number;
  readonly p1: number;
  readonly p2: number;
  readonly p3: number;
}

function srcDims(src: CanvasImageSource | { readonly width: number; readonly height: number }, fw: number, fh: number): [number, number] {
  const s = src as { videoWidth?: number; naturalWidth?: number; width?: number; videoHeight?: number; naturalHeight?: number; height?: number };
  return [s.videoWidth || s.naturalWidth || (typeof s.width === 'number' ? s.width : fw), s.videoHeight || s.naturalHeight || (typeof s.height === 'number' ? s.height : fh)];
}

export function resolveTransitionShaderSpec(id: string, params: Readonly<Record<string, number | string | boolean>>): TransitionShaderSpec {
  const f = Number(params.feather ?? 0.08);
  const ang = Number(params.angleDeg ?? 35);
  if (id === 'transition:film-dissolve') return { family: 'optics', mode: 1, p0: f, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:additive-dissolve') return { family: 'optics', mode: 2, p0: f, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:non-additive-dissolve') return { family: 'optics', mode: 3, p0: f, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:luma-wipe') return { family: 'optics', mode: 4, p0: f, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:dip-black') return { family: 'optics', mode: 5, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:dip-white') return { family: 'optics', mode: 6, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:tv-shutoff') return { family: 'optics', mode: 7, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:mix-blur' || id === 'transition:ae-dir-blur-cut') return { family: 'optics', mode: 8, p0: (ang * Math.PI) / 180, p1: 0, p2: 0, p3: 0 };
  if (id.includes('whip-') || id.includes('slide-') || id.includes('push-')) {
    const isH = id.includes('left') || id.includes('right');
    const dir = id.includes('right') || id.includes('down') ? -1 : 1;
    return { family: 'optics', mode: 9, p0: isH ? 0 : 1, p1: dir, p2: id.startsWith('transition:whip-') ? 1 : 0, p3: 0 };
  }
  if (id === 'transition:zoom-in' || id === 'transition:zoom-out' || id === 'transition:spin-cw' || id === 'transition:spin-ccw' || id === 'transition:rotate-zoom' || id === 'transition:ae-cc-radial-scale') {
    const spin = id === 'transition:rotate-zoom' ? Math.PI * 0.5 : id === 'transition:spin-cw' ? Math.PI : id === 'transition:spin-ccw' ? -Math.PI : 0;
    const kZ = id === 'transition:ae-cc-radial-scale' ? 2.1 : id === 'transition:rotate-zoom' ? 2.6 : (id === 'transition:spin-cw' || id === 'transition:spin-ccw') ? 0.55 : 1.5;
    return { family: 'optics', mode: 10, p0: id === 'transition:zoom-out' ? 1 : 0, p1: kZ, p2: spin, p3: 0 };
  }
  if (id === 'transition:chromatic-zoom' || id === 'transition:vr-chroma-leaks' || id === 'transition:vr-mobius-zoom') return { family: 'optics', mode: 11, p0: 0, p1: 1.4, p2: 0, p3: 0 };
  if (id === 'transition:film-roll') return { family: 'optics', mode: 12, p0: Number(params.rolls ?? 2), p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:ae-optics-comp') return { family: 'optics', mode: 13, p0: 1.35, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:3d-cube') return { family: 'geom3d', mode: 1, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:page-curl') return { family: 'geom3d', mode: 2, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:mosaic') return { family: 'geom3d', mode: 8, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:3d-flip' || id === 'transition:ae-card-wipe' || id === 'transition:ae-cc-grid-wipe' || id === 'transition:ae-cc-twister' || id === 'transition:ae-shatter-poly') {
    const single = id === 'transition:3d-flip';
    return { family: 'geom3d', mode: 3, p0: single ? 1 : Number(params.cols ?? 5), p1: single ? 1 : Number(params.rows ?? 4), p2: 0, p3: 0 };
  }
  if (id === 'transition:glitch-cut' || id === 'transition:glitch-rgb-tear' || id === 'transition:ae-turbulent-dissolve' || id === 'transition:ink-blot') return { family: 'geom3d', mode: 5, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:ripple-dissolve' || id === 'transition:liquid-warp') return { family: 'geom3d', mode: 6, p0: id === 'transition:liquid-warp' ? 16 : 24, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:morph-cut') return { family: 'geom3d', mode: 7, p0: 0, p1: 0, p2: 0, p3: 0 };

  const sdfSub = id.includes('round') || id.includes('shutter') || id.includes('heart') || id.includes('star') ? 1 : id.includes('diamond') || id.includes('jaws') ? 2 : id.includes('quad') ? 3 : (id.includes('doors') || id.includes('barn')) ? 4 : (id.includes('blinds') || id.includes('band-slide')) ? 5 : id.includes('clock') ? 6 : 7;
  const p2 = id === 'transition:doors-close' ? 1 : (id.includes('blinds') || id.includes('band-slide')) ? Number(params.bands ?? 6) : id === 'transition:curtain' ? 90 : id === 'transition:wipe-left' ? Number(params.angleDeg ?? 0) : ang;
  const p3 = id === 'transition:ae-cc-light-wipe' ? 2 : (id === 'transition:barn-doors-v' || id === 'transition:blinds-h') ? 1 : 0;
  return { family: 'geom3d', mode: 4, p0: sdfSub, p1: f, p2, p3 };
}

export class GpuTransitionRunner {
  private uniformBuf: unknown = null;

  prewarm(gpu: ExcatWebGpuCompositor): void {
    const fmt = gpu.getCanvasFormat();
    gpu.getOrCreatePipeline('trOptics', EXCAT_TRANS_OPTICS_MOTION_WGSL, 'fs_trans_optics', fmt);
    gpu.getOrCreatePipeline('trGeom3d', EXCAT_TRANS_GEOM_3D_WGSL, 'fs_trans_geom3d', fmt);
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
    finalTargetFormat: string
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
    mpRunner.renderPasses(gpu, srcA, pA.uniforms, pA.extraPasses, width, height, lod === 2, pair.rtA.createView(), pair.format, false);
    if (pB.lutKey && pB.lutAtlas) gpu.uploadLut17(pB.lutKey, pB.lutAtlas);
    if (pB.curveLut256) gpu.uploadCurveLut1D(pB.curveLut256);
    mpRunner.renderPasses(gpu, srcB, pB.uniforms, pB.extraPasses, width, height, lod === 2, pair.rtB.createView(), pair.format, false);

    if (!this.uniformBuf) this.uniformBuf = dev.createBuffer({ size: 48, usage: 0x0040 | 0x0008 });
    const spec = resolveTransitionShaderSpec(seam.effectId, seam.params);
    const p = Math.max(0, Math.min(1, seam.progress));
    const e = p * p * (3 - 2 * p);
    dev.queue.writeBuffer(this.uniformBuf, 0, new Float32Array([spec.mode, p, e, width / Math.max(1, height), spec.p0, spec.p1, spec.p2, spec.p3, lod, 0, 0, 0]) as unknown as BufferSource);

    const pipe = spec.family === 'optics'
      ? gpu.getOrCreatePipeline('trOptics', EXCAT_TRANS_OPTICS_MOTION_WGSL, 'fs_trans_optics', finalTargetFormat)
      : gpu.getOrCreatePipeline('trGeom3d', EXCAT_TRANS_GEOM_3D_WGSL, 'fs_trans_geom3d', finalTargetFormat);
    const bg = dev.createBindGroup({
      layout: pipe.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: gpu.getSampler() }, { binding: 1, resource: pair.rtA.createView() }, { binding: 2, resource: pair.rtB.createView() }, { binding: 3, resource: { buffer: this.uniformBuf } }],
    });
    gpu.submitPassToView(pipe, bg, finalTargetView);
    excatHardwareChannel.recordRenderPath('webgpu-transition');
  }
}
