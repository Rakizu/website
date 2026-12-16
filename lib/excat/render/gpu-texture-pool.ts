// SPDX-License-Identifier: MIT

import type { GpuTextureLike } from './gpu-types';

export type { GpuTextureLike };

export interface GpuDeviceAllocatorLike {
  createTexture(desc: { size: [number, number]; format: string; usage: number }): GpuTextureLike;
}

export interface PyramidLevel {
  readonly width: number;
  readonly height: number;
  readonly texA: GpuTextureLike;
  readonly texB: GpuTextureLike;
}

export interface WorkTexturePair {
  readonly width: number;
  readonly height: number;
  readonly format: 'rgba16float' | 'rgba8unorm';
  readonly rtA: GpuTextureLike;
  readonly rtB: GpuTextureLike;
  readonly viewA: unknown;
  readonly viewB: unknown;
}

/** Pooled multi-level ping-pong GPUTexture allocator with adaptive scrub scaling & device-lost cleanup. */
export class GpuTexturePool {
  private levels: PyramidLevel[] = [];
  private workPair: WorkTexturePair | null = null;
  private transPair: WorkTexturePair | null = null;
  private generation = 0;
  private baseW = 0;
  private baseH = 0;
  private activeFormat: 'rgba16float' | 'rgba8unorm' = 'rgba8unorm';
  private lastInteractMs = 0;

  constructor(private readonly supportsRgba16Float = false) {
    this.activeFormat = supportsRgba16Float ? 'rgba16float' : 'rgba8unorm';
  }

  get format(): 'rgba16float' | 'rgba8unorm' { return this.activeFormat; }
  get currentGeneration(): number { return this.generation; }

  markInteraction(nowMs = Date.now()): void { this.lastInteractMs = nowMs; }

  /** Adaptive Resolution Scaling: 0.5x during scrub/drag, 1.0x after 80ms rest. */
  resolveRenderScale(isScrubbing: boolean, nowMs = Date.now()): 0.5 | 1.0 {
    if (isScrubbing || nowMs - this.lastInteractMs < 80) return 0.5;
    return 1.0;
  }

  ensureWorkPair(device: GpuDeviceAllocatorLike, width: number, height: number, preferHdr = false): WorkTexturePair {
    const w = Math.max(16, Math.round(width));
    const h = Math.max(16, Math.round(height));
    const fmt: 'rgba16float' | 'rgba8unorm' = preferHdr && this.supportsRgba16Float ? 'rgba16float' : 'rgba8unorm';
    if (this.workPair && this.workPair.width === w && this.workPair.height === h && this.workPair.format === fmt) {
      return this.workPair;
    }
    this.workPair?.rtA.destroy?.();
    this.workPair?.rtB.destroy?.();
    const usage = 0x0004 | 0x0010 | 0x0002;
    const rtA = device.createTexture({ size: [w, h], format: fmt, usage });
    const rtB = device.createTexture({ size: [w, h], format: fmt, usage });
    this.workPair = {
      width: w,
      height: h,
      format: fmt,
      rtA,
      rtB,
      viewA: rtA.createView(),
      viewB: rtB.createView(),
    };
    this.generation += 1;
    return this.workPair;
  }

  ensureTransitionPair(device: GpuDeviceAllocatorLike, width: number, height: number, preferHdr = false): WorkTexturePair {
    const w = Math.max(16, Math.round(width));
    const h = Math.max(16, Math.round(height));
    const fmt: 'rgba16float' | 'rgba8unorm' = preferHdr && this.supportsRgba16Float ? 'rgba16float' : 'rgba8unorm';
    if (this.transPair && this.transPair.width === w && this.transPair.height === h && this.transPair.format === fmt) return this.transPair;
    this.transPair?.rtA.destroy?.();
    this.transPair?.rtB.destroy?.();
    const usage = 0x0004 | 0x0010 | 0x0002;
    const rtA = device.createTexture({ size: [w, h], format: fmt, usage });
    const rtB = device.createTexture({ size: [w, h], format: fmt, usage });
    this.transPair = { width: w, height: h, format: fmt, rtA, rtB, viewA: rtA.createView(), viewB: rtB.createView() };
    this.generation += 1;
    return this.transPair;
  }

  ensurePyramid(device: GpuDeviceAllocatorLike, width: number, height: number, levelCount = 5): readonly PyramidLevel[] {
    const w = Math.max(16, Math.round(width));
    const h = Math.max(16, Math.round(height));
    const count = Math.max(1, Math.min(7, levelCount));
    if (this.baseW === w && this.baseH === h && this.levels.length === count) return this.levels;

    for (const lvl of this.levels) { lvl.texA.destroy?.(); lvl.texB.destroy?.(); }
    this.levels = [];
    this.baseW = w;
    this.baseH = h;
    this.generation += 1;

    const usage = 0x0004 | 0x0010 | 0x0002;
    let lw = Math.max(2, Math.floor(w / 2));
    let lh = Math.max(2, Math.floor(h / 2));
    for (let i = 0; i < count; i += 1) {
      this.levels.push({
        width: lw, height: lh,
        texA: device.createTexture({ size: [lw, lh], format: this.activeFormat, usage }),
        texB: device.createTexture({ size: [lw, lh], format: this.activeFormat, usage }),
      });
      lw = Math.max(2, Math.floor(lw / 2));
      lh = Math.max(2, Math.floor(lh / 2));
    }
    return this.levels;
  }

  destroyAll(): void {
    for (const lvl of this.levels) { lvl.texA.destroy?.(); lvl.texB.destroy?.(); }
    this.levels = [];
    this.workPair?.rtA.destroy?.();
    this.workPair?.rtB.destroy?.();
    this.workPair = null;
    this.transPair?.rtA.destroy?.();
    this.transPair?.rtB.destroy?.();
    this.transPair = null;
    this.baseW = 0;
    this.baseH = 0;
  }
}
