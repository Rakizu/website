// SPDX-License-Identifier: MIT

import { MAX_SUBCOMP_DEPTH, SUBCOMP_PREFIX } from '../core/sequence-dag';
import type { FramePlan, PlannedLayer } from './frame-planner';
import type { GpuTextureLike } from './gpu-types';
import { planLayerGpuPasses } from './gpu-pass-planner';
import type { GpuMultipassRunner } from './gpu-multipass-runner';
import type { GpuTransitionRunner } from './gpu-transition-runner';
import type { ExcatWebGpuCompositor } from './webgpu-compositor';

export interface GpuTextureSourceRef {
  readonly gpuTextureView: unknown;
  readonly width: number;
  readonly height: number;
}

/** Per-frame diamond-safe WebGPU texture cache for nested sequences (subPlans). */
export class GpuSubcompCache {
  private readonly textures = new Map<string, { readonly tex: GpuTextureLike; readonly view: unknown; readonly w: number; readonly h: number }>();

  renderSubcompTexture(
    gpu: ExcatWebGpuCompositor,
    mpRunner: GpuMultipassRunner,
    trRunner: GpuTransitionRunner,
    plan: FramePlan,
    key: string,
    resolveRaw: (layer: PlannedLayer) => CanvasImageSource | null,
    lod: 0 | 1 | 2,
    depth = 0,
    frameVisited = new Map<string, GpuTextureSourceRef>()
  ): GpuTextureSourceRef | null {
    const cached = frameVisited.get(key);
    if (cached) return cached;
    if (depth >= MAX_SUBCOMP_DEPTH || !plan.subPlans?.[key]) return null;
    const childPlan = plan.subPlans[key];
    const dev = gpu.getDevice();
    const w = Math.max(16, Math.round(childPlan.width));
    const h = Math.max(16, Math.round(childPlan.height));
    const fmt = gpu.getCanvasFormat();
    const prev = this.textures.get(key);
    let entry = prev && prev.w === w && prev.h === h ? prev : null;
    if (!entry) {
      prev?.tex.destroy?.();
      const tex = dev.createTexture({ size: [w, h], format: fmt, usage: 0x0004 | 0x0010 | 0x0002 });
      entry = { tex, view: tex.createView(), w, h };
      this.textures.set(key, entry);
    }
    const { view } = entry;

    const resolveAny = (l: PlannedLayer): CanvasImageSource | GpuTextureSourceRef | null => {
      if (l.mediaId?.startsWith(SUBCOMP_PREFIX) && childPlan.subPlans) {
        return this.renderSubcompTexture(gpu, mpRunner, trRunner, childPlan, `${l.mediaId.slice(SUBCOMP_PREFIX.length)}@${l.sourceTime}`, resolveRaw, lod, depth + 1, frameVisited);
      }
      return resolveRaw(l);
    };

    const seam = childPlan.activeTransition;
    const mediaLayers = childPlan.layers.filter((l) => l.kind === 'media' && l.transform.opacity > 0.001);
    if (seam) {
      const lA = mediaLayers.find((l) => l.clipId === seam.clipAId);
      const lB = mediaLayers.find((l) => l.clipId === seam.clipBId);
      const sA = lA ? resolveAny(lA) : null;
      const sB = lB ? resolveAny(lB) : null;
      if (lA && lB && sA && sB) {
        trRunner.renderTransition(gpu, mpRunner, seam, lA, lB, sA, sB, w, h, lod, view, fmt);
      }
    } else if (mediaLayers[0]) {
      const l0 = mediaLayers[0];
      const s0 = resolveAny(l0);
      if (s0) {
        const dims = 'gpuTextureView' in s0 ? [s0.width, s0.height] : [w, h];
        const p = planLayerGpuPasses(l0, w, h, dims[0], dims[1], lod);
        if (p.lutKey && p.lutAtlas) gpu.uploadLut17(p.lutKey, p.lutAtlas);
        if (p.curveLut256) gpu.uploadCurveLut1D(p.curveLut256);
        mpRunner.renderPasses(gpu, s0, p.uniforms, p.extraPasses, w, h, lod === 2, view, fmt, false);
      }
    }
    const ref: GpuTextureSourceRef = { gpuTextureView: view, width: w, height: h };
    frameVisited.set(key, ref);
    return ref;
  }

  dispose(): void {
    for (const e of this.textures.values()) e.tex.destroy?.();
    this.textures.clear();
  }
}
