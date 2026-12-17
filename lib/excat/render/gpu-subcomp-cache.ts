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

interface SubcompTexSlot {
  readonly tex: GpuTextureLike;
  readonly view: unknown;
  readonly w: number;
  readonly h: number;
  readonly fmt: string;
}

const MAX_SUBCOMP_TEXTURES = 8;

/** Bounded per-frame diamond-safe WebGPU texture cache for nested sequences (zero VRAM leak across hours). */
export class GpuSubcompCache {
  private readonly slots: SubcompTexSlot[] = [];
  private frameCursor = 0;

  beginFrame(): void {
    this.frameCursor = 0;
    while (this.slots.length > MAX_SUBCOMP_TEXTURES) {
      this.slots.pop()?.tex.destroy?.();
    }
  }

  private acquireSlot(gpu: ExcatWebGpuCompositor, w: number, h: number, fmt: string): SubcompTexSlot {
    const idx = this.frameCursor;
    this.frameCursor += 1;
    const prev = this.slots[idx];
    if (prev && prev.w === w && prev.h === h && prev.fmt === fmt) return prev;
    prev?.tex.destroy?.();
    const tex = gpu.getDevice().createTexture({ size: [w, h], format: fmt, usage: 0x0004 | 0x0010 | 0x0002 });
    const next: SubcompTexSlot = { tex, view: tex.createView(), w, h, fmt };
    this.slots[idx] = next;
    return next;
  }

  renderSubcompTexture(
    gpu: ExcatWebGpuCompositor,
    mpRunner: GpuMultipassRunner,
    trRunner: GpuTransitionRunner,
    plan: FramePlan,
    key: string,
    resolveRaw: (layer: PlannedLayer) => CanvasImageSource | null,
    lod: 0 | 1 | 2,
    depth = 0,
    frameVisited = new Map<string, GpuTextureSourceRef>(),
    rtScale = 1
  ): GpuTextureSourceRef | null {
    const cached = frameVisited.get(key);
    if (cached) return cached;
    if (depth >= MAX_SUBCOMP_DEPTH || !plan.subPlans?.[key]) return null;
    const childPlan = plan.subPlans[key];
    const scale = Math.max(0.1, Math.min(1, Number.isFinite(rtScale) ? rtScale : 1));
    const w = Math.max(16, Math.round(childPlan.width * scale));
    const h = Math.max(16, Math.round(childPlan.height * scale));
    const fmt = gpu.getCanvasFormat();
    const entry = this.acquireSlot(gpu, w, h, fmt);
    const { view } = entry;

    const resolveAny = (l: PlannedLayer): CanvasImageSource | GpuTextureSourceRef | null => {
      if (l.mediaId?.startsWith(SUBCOMP_PREFIX) && childPlan.subPlans) {
        return this.renderSubcompTexture(gpu, mpRunner, trRunner, childPlan, `${l.mediaId.slice(SUBCOMP_PREFIX.length)}@${l.sourceTime}`, resolveRaw, lod, depth + 1, frameVisited, scale);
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
      if (lA && lB && sA && sB) trRunner.renderTransition(gpu, mpRunner, seam, lA, lB, sA, sB, w, h, lod, view, fmt);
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

  getSlotCount(): number { return this.slots.length; }

  dispose(): void {
    for (const s of this.slots) s.tex.destroy?.();
    this.slots.length = 0;
    this.frameCursor = 0;
  }
}
