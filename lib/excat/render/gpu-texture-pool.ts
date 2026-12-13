// SPDX-License-Identifier: MIT

export interface GpuTextureLike {
  createView(): unknown;
  destroy?: () => void;
}

export interface GpuDeviceAllocatorLike {
  createTexture(desc: { size: [number, number]; format: string; usage: number }): GpuTextureLike;
}

export interface PyramidLevel {
  readonly width: number;
  readonly height: number;
  readonly texA: GpuTextureLike;
  readonly texB: GpuTextureLike;
}

/** Pooled multi-level ping-pong GPUTexture allocator with adaptive scrub scaling & device-lost cleanup. */
export class GpuTexturePool {
  private levels: PyramidLevel[] = [];
  private generation = 0;
  private baseW = 0;
  private baseH = 0;
  private activeFormat: 'rgba16float' | 'rgba8unorm' = 'rgba8unorm';
  private lastInteractMs = 0;

  constructor(private readonly supportsRgba16Float = false) {
    this.activeFormat = supportsRgba16Float ? 'rgba16float' : 'rgba8unorm';
  }

  get format(): 'rgba16float' | 'rgba8unorm' {
    return this.activeFormat;
  }

  get currentGeneration(): number {
    return this.generation;
  }

  markInteraction(nowMs = Date.now()): void {
    this.lastInteractMs = nowMs;
  }

  /** Adaptive Resolution Scaling: 0.5x during scrub/drag, 1.0x after 80ms rest. */
  resolveRenderScale(isScrubbing: boolean, nowMs = Date.now()): 0.5 | 1.0 {
    if (isScrubbing || nowMs - this.lastInteractMs < 80) return 0.5;
    return 1.0;
  }

  ensurePyramid(
    device: GpuDeviceAllocatorLike,
    width: number,
    height: number,
    levelCount = 5
  ): readonly PyramidLevel[] {
    const w = Math.max(16, Math.round(width));
    const h = Math.max(16, Math.round(height));
    const count = Math.max(1, Math.min(7, levelCount));
    if (this.baseW === w && this.baseH === h && this.levels.length === count) {
      return this.levels;
    }

    this.destroyAll();
    this.baseW = w;
    this.baseH = h;
    this.generation += 1;

    const usage = 0x0004 | 0x0010 | 0x0002; // TEXTURE_BINDING | RENDER_ATTACHMENT | COPY_DST
    let lw = Math.max(2, Math.floor(w / 2));
    let lh = Math.max(2, Math.floor(h / 2));
    for (let i = 0; i < count; i += 1) {
      this.levels.push({
        width: lw,
        height: lh,
        texA: device.createTexture({ size: [lw, lh], format: this.activeFormat, usage }),
        texB: device.createTexture({ size: [lw, lh], format: this.activeFormat, usage }),
      });
      lw = Math.max(2, Math.floor(lw / 2));
      lh = Math.max(2, Math.floor(lh / 2));
    }
    return this.levels;
  }

  destroyAll(): void {
    for (const lvl of this.levels) {
      lvl.texA.destroy?.();
      lvl.texB.destroy?.();
    }
    this.levels = [];
    this.baseW = 0;
    this.baseH = 0;
  }
}
