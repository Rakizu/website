// SPDX-License-Identifier: MIT

export interface AudioOutputContextLike {
  readonly state: string;
  readonly currentTime: number;
  getOutputTimestamp?: () => { readonly contextTime?: number; readonly performanceTime?: number };
  suspend?: () => Promise<void>;
  resume?: () => Promise<void>;
}

/**
 * Extrapolates sub-millisecond hardware audio clock without quantum staircase jitter or multi-hour quartz drift.
 */
export function readExtrapolatedAudioSec(
  ctx: AudioOutputContextLike | null,
  wasPlaying: boolean,
  activeSourceCount: number,
  nowPerfMs?: number
): number | null {
  if (!ctx || !wasPlaying || activeSourceCount === 0 || ctx.state !== 'running') return null;
  const ts = ctx.getOutputTimestamp?.();
  if (ts && typeof ts.contextTime === 'number' && Number.isFinite(ts.contextTime) && ts.contextTime > 0) {
    if (typeof ts.performanceTime === 'number' && Number.isFinite(ts.performanceTime) && ts.performanceTime > 0) {
      const now = nowPerfMs ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());
      const extSec = Math.max(0, Math.min(0.05, (now - ts.performanceTime) / 1000));
      return ts.contextTime + extSec;
    }
    return ts.contextTime;
  }
  return Number.isFinite(ctx.currentTime) && ctx.currentTime > 0 ? ctx.currentTime : null;
}

export function attachEndedAudioCleanup(params: {
  readonly src: { onended: ((...args: never[]) => unknown) | null; disconnect(): void };
  readonly gainNode: { disconnect(): void };
  readonly chainNodes: readonly { disconnect(): void }[];
  readonly chainOscs: readonly { stop(): void; disconnect(): void }[];
  readonly activeSources: { indexOf(v: unknown): number; splice(i: number, c: number): void };
  readonly activeNodes: { indexOf(v: unknown): number; splice(i: number, c: number): void };
  readonly activeOscs: { indexOf(v: unknown): number; splice(i: number, c: number): void };
  readonly tailTimers: ReturnType<typeof setTimeout>[];
  readonly tailExtendSec: number;
}): void {
  const removeFrom = (arr: { indexOf(v: unknown): number; splice(i: number, c: number): void }, item: unknown) => {
    const idx = arr.indexOf(item);
    if (idx >= 0) arr.splice(idx, 1);
  };
  const disconnectNow = () => {
    try { params.src.disconnect(); } catch { /* ignore */ }
    try { params.gainNode.disconnect(); } catch { /* ignore */ }
    removeFrom(params.activeSources, params.src);
    removeFrom(params.activeNodes, params.gainNode);
    for (const o of params.chainOscs) {
      try { o.stop(); } catch { /* ignore */ }
      try { o.disconnect(); } catch { /* ignore */ }
      removeFrom(params.activeOscs, o);
    }
    for (const n of params.chainNodes) {
      try { n.disconnect(); } catch { /* ignore */ }
      removeFrom(params.activeNodes, n);
    }
  };

  params.src.onended = () => {
    params.src.onended = null;
    if (params.tailExtendSec <= 0) { disconnectNow(); return; }
    const tid = setTimeout(() => {
      const idx = params.tailTimers.indexOf(tid);
      if (idx >= 0) params.tailTimers.splice(idx, 1);
      disconnectNow();
    }, Math.round(params.tailExtendSec * 1000) + 20);
    (tid as unknown as { unref?: () => void })?.unref?.();
    params.tailTimers.push(tid);
  };
}

export class IdleAudioSuspendTimer {
  private timer: ReturnType<typeof setTimeout> | null = null;

  cancel(): void {
    if (this.timer !== null) { clearTimeout(this.timer); this.timer = null; }
  }

  arm(ctx: AudioOutputContextLike | null, delayMs = 30_000): void {
    this.cancel();
    if (!ctx || typeof ctx.suspend !== 'function' || delayMs <= 0) return;
    const t = setTimeout(() => {
      this.timer = null;
      if (ctx.state === 'running') void ctx.suspend?.().catch(() => undefined);
    }, delayMs);
    (t as unknown as { unref?: () => void })?.unref?.();
    this.timer = t;
  }
}
