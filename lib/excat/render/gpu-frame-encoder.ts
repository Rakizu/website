// SPDX-License-Identifier: MIT

import type { GpuClearColorLike, GpuDeviceLike, GpuPipelineLike } from './gpu-types';

export interface EncodePassOpts {
  readonly loadOp?: 'clear' | 'load';
  readonly clearColor?: GpuClearColorLike;
  readonly readDeps?: readonly unknown[];
}

const DEFAULT_CLEAR: GpuClearColorLike = { r: 0, g: 0, b: 0, a: 0 };
const MAX_UNIFORM_SLOTS = 64;

/** Single-submit frame command encoder with pooled uniform slots and queue W-a-R hazard guard. */
export class GpuFrameEncoder {
  private readonly uniformSlots: unknown[] = [];
  private slotCursor = 0;
  private activeEncoder: ReturnType<GpuDeviceLike['createCommandEncoder']> | null = null;
  private encodedPassesInEncoder = 0;
  private frameSubmits = 0;
  private framePasses = 0;
  private readonly readResources = new Set<unknown>();
  private readonly lastCurve256 = new Uint8Array(256);
  private hasCurve = false;
  private readonly curveRgbaScratch = new Uint8Array(256 * 4);

  constructor(private readonly device: GpuDeviceLike) {}

  get totalFrameSubmits(): number { return this.frameSubmits; }
  get totalFramePasses(): number { return this.framePasses; }

  beginFrame(): void {
    if (this.encodedPassesInEncoder > 0) this.flush();
    this.frameSubmits = 0;
    this.framePasses = 0;
  }

  allocUniformBuffer(data: Float32Array): unknown {
    if (this.slotCursor >= MAX_UNIFORM_SLOTS) this.flush();
    let buf = this.uniformSlots[this.slotCursor];
    if (!buf) {
      buf = this.device.createBuffer({ size: Math.max(96, data.byteLength), usage: 0x0040 | 0x0008 });
      this.uniformSlots[this.slotCursor] = buf;
    }
    this.slotCursor += 1;
    this.device.queue.writeBuffer(buf, 0, data as unknown as BufferSource);
    return buf;
  }

  noteRead(resource: unknown): void {
    if (resource && this.encodedPassesInEncoder > 0) this.readResources.add(resource);
  }

  beforeWrite(resource: unknown): void {
    if (resource && this.encodedPassesInEncoder > 0 && this.readResources.has(resource)) {
      this.flush();
    }
  }

  packChangedCurveRgba(curve256: Uint8Array): Uint8Array | null {
    if (curve256.byteLength !== 256) return null;
    let changed = !this.hasCurve;
    if (!changed) {
      for (let i = 0; i < 256; i += 1) {
        if (this.lastCurve256[i] !== curve256[i]) { changed = true; break; }
      }
    }
    if (!changed) return null;
    this.lastCurve256.set(curve256);
    this.hasCurve = true;
    for (let i = 0; i < 256; i += 1) {
      const v = curve256[i];
      const o = i * 4;
      this.curveRgbaScratch[o] = v;
      this.curveRgbaScratch[o + 1] = v;
      this.curveRgbaScratch[o + 2] = v;
      this.curveRgbaScratch[o + 3] = 255;
    }
    return this.curveRgbaScratch;
  }

  encodePass(pipe: GpuPipelineLike | null, bindGroup: unknown, targetView: unknown, opts?: EncodePassOpts): void {
    if (!this.activeEncoder) this.activeEncoder = this.device.createCommandEncoder();
    const pass = this.activeEncoder.beginRenderPass({
      colorAttachments: [{
        view: targetView,
        loadOp: opts?.loadOp ?? 'clear',
        clearValue: opts?.clearColor ?? DEFAULT_CLEAR,
        storeOp: 'store',
      }],
    });
    if (pipe && bindGroup) {
      pass.setPipeline(pipe);
      pass.setBindGroup(0, bindGroup);
      pass.draw(4);
    }
    pass.end();
    this.encodedPassesInEncoder += 1;
    this.framePasses += 1;
    if (opts?.readDeps) {
      for (let i = 0; i < opts.readDeps.length; i += 1) {
        if (opts.readDeps[i]) this.readResources.add(opts.readDeps[i]);
      }
    }
  }

  flush(): number {
    if (this.activeEncoder && this.encodedPassesInEncoder > 0) {
      this.device.queue.submit([this.activeEncoder.finish()]);
      this.frameSubmits += 1;
    }
    this.activeEncoder = null;
    this.encodedPassesInEncoder = 0;
    this.slotCursor = 0;
    this.readResources.clear();
    return this.frameSubmits;
  }

  dispose(): void {
    this.activeEncoder = null;
    this.encodedPassesInEncoder = 0;
    this.slotCursor = 0;
    this.readResources.clear();
    this.hasCurve = false;
    for (let i = 0; i < this.uniformSlots.length; i += 1) {
      (this.uniformSlots[i] as { destroy?: () => void } | undefined)?.destroy?.();
    }
    this.uniformSlots.length = 0;
  }
}

interface RunnerBgEntry {
  gen: number;
  groups: Map<string, WeakMap<object, unknown>>;
}

/** Per-GPU generation-scoped WeakMap BindGroup cache eliminating per-frame createBindGroup churn. */
export class CachedBindGroupMap {
  private readonly states = new WeakMap<object, RunnerBgEntry>();
  private readonly viewStates = new WeakMap<object, Map<string, WeakMap<object, unknown>>>();

  clear(gpu: object): void { this.states.delete(gpu); }

  getOrCreateForView(view: object, key: string, uBuf: unknown, create: () => unknown): unknown {
    let groups = this.viewStates.get(view);
    if (!groups) { groups = new Map(); this.viewStates.set(view, groups); }
    let uMap = groups.get(key);
    if (!uMap) { uMap = new WeakMap(); groups.set(key, uMap); }
    const hit = uMap.get(uBuf as object);
    if (hit) return hit;
    const created = create();
    uMap.set(uBuf as object, created);
    return created;
  }

  getOrCreate(gpu: object, gen: number, key: string, uBuf: unknown, create: () => unknown): unknown {
    let st = this.states.get(gpu);
    if (!st) { st = { gen, groups: new Map() }; this.states.set(gpu, st); }
    else if (st.gen !== gen) { st.groups.clear(); st.gen = gen; }
    let uMap = st.groups.get(key);
    if (!uMap) { uMap = new WeakMap(); st.groups.set(key, uMap); }
    const hit = uMap.get(uBuf as object);
    if (hit) return hit;
    const created = create();
    uMap.set(uBuf as object, created);
    return created;
  }
}
