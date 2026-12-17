// SPDX-License-Identifier: MIT

export interface ProxyFrameSample {
  readonly frameIndex: number;
  readonly width: number;
  readonly height: number;
  readonly maskAlpha: Uint8Array;
  readonly rgba: Uint8ClampedArray;
}

const MAX_TEMPORAL_KEYS = 12;

export class TemporalEffectStateStore {
  private lastFrameByKey = new Map<string, number>();
  private emaMasks = new Map<string, Float32Array>();
  private ringBuffers = new Map<string, ProxyFrameSample[]>();

  /** Detects non-sequential seek/scrubbing jumps and resets temporal EMA and ring buffer state. */
  prepareFrame(key: string, currentFrameIndex: number, rawAlpha: Uint8Array, sampleRgba: Uint8ClampedArray, w: number, h: number, trailCount: number): {
    readonly smoothedAlpha: Uint8Array;
    readonly history: readonly ProxyFrameSample[];
    readonly didReset: boolean;
  } {
    const prevIdx = this.lastFrameByKey.get(key);
    const isSequential = prevIdx !== undefined && currentFrameIndex === prevIdx + 1;
    const prevEma = this.emaMasks.get(key);
    const sameShape = prevEma !== undefined && prevEma.length === rawAlpha.length;
    const didReset = !isSequential || !sameShape;

    const ema = didReset ? new Float32Array(rawAlpha.length) : prevEma!;
    const outAlpha = new Uint8Array(rawAlpha.length);
    for (let i = 0; i < rawAlpha.length; i += 1) {
      const val = didReset ? rawAlpha[i] : 0.7 * rawAlpha[i] + 0.3 * ema[i];
      ema[i] = val;
      outAlpha[i] = Math.max(0, Math.min(255, Math.round(val)));
    }
    this.emaMasks.delete(key);
    this.emaMasks.set(key, ema);

    const maxHistory = Math.max(1, Math.min(10, Math.round(trailCount)));
    const ring = didReset ? [] : [...(this.ringBuffers.get(key) ?? [])];
    ring.push({ frameIndex: currentFrameIndex, width: w, height: h, maskAlpha: outAlpha, rgba: new Uint8ClampedArray(sampleRgba) });
    while (ring.length > maxHistory) ring.shift();

    this.ringBuffers.delete(key);
    this.ringBuffers.set(key, ring);
    this.lastFrameByKey.delete(key);
    this.lastFrameByKey.set(key, currentFrameIndex);
    while (this.lastFrameByKey.size > MAX_TEMPORAL_KEYS) {
      const oldest = this.lastFrameByKey.keys().next().value;
      if (oldest === undefined) break;
      this.lastFrameByKey.delete(oldest);
      this.emaMasks.delete(oldest);
      this.ringBuffers.delete(oldest);
    }
    return { smoothedAlpha: outAlpha, history: ring, didReset };
  }

  resetAll(): void {
    this.lastFrameByKey.clear();
    this.emaMasks.clear();
    this.ringBuffers.clear();
  }
}
