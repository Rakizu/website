// SPDX-License-Identifier: MIT

import { applyColorEffectsToRgba } from '../effects/filters-color';
import { measureStorageSpeed } from '../host/storage-bench';

export type DeviceTier = 'low' | 'mid' | 'high';

export interface TierBudget {
  readonly tier: DeviceTier;
  readonly slowStorage: boolean;
  readonly previewLongSidePlaying: number;
  readonly previewLongSidePaused: number;
  readonly frameCacheBytes: number;
  readonly maxDecoderReaders: number;
  readonly backgroundJobs: number;
  readonly smartCache: boolean;
  readonly maxModelBytes: number;
  readonly proxyKeyFrameSec: number;
  readonly opfsMaxBytes: number;
}

export interface PerfTelemetry {
  readonly fps: number;
  readonly renderMs: number;
  readonly longSide: number;
  readonly droppedFrames: number;
  readonly heapMb: number | null;
}

export let LOW_BENCH_MS = 18;
export let MID_BENCH_MS = 9;
const STORAGE_KEY = 'excat.tier.v1';

let userOverride: DeviceTier | null = null;
let measuredBudget: TierBudget | null = null;
let lastBenchMs = 0;
let telemetry: PerfTelemetry = { fps: 0, renderMs: 0, longSide: 640, droppedFrames: 0, heapMb: null };
const listeners = new Set<() => void>();
let initPromise: Promise<TierBudget> | null = null;

export function setTierThresholdsForCalibration(lowMs: number, midMs: number): void {
  LOW_BENCH_MS = lowMs;
  MID_BENCH_MS = midMs;
}

export function classifyTier(p: { memGb?: number; cores: number; benchMs: number; slowStorage: boolean }): DeviceTier {
  if ((p.memGb !== undefined && p.memGb <= 4) || (p.cores <= 4 && p.benchMs > LOW_BENCH_MS) || p.slowStorage) {
    return 'low';
  }
  if (p.benchMs > MID_BENCH_MS || (p.memGb !== undefined && p.memGb <= 8)) return 'mid';
  return 'high';
}

export function budgetFor(tier: DeviceTier, slowStorage: boolean): TierBudget {
  const smartCache = tier === 'low' ? false : !slowStorage;
  if (tier === 'low') {
    return {
      tier, slowStorage, previewLongSidePlaying: 640, previewLongSidePaused: 1280,
      frameCacheBytes: 96 * 1024 * 1024, maxDecoderReaders: 2, backgroundJobs: 1,
      smartCache: false, maxModelBytes: 50 * 1024 * 1024, proxyKeyFrameSec: 0.5, opfsMaxBytes: 1024 * 1024 * 1024,
    };
  }
  if (tier === 'mid') {
    return {
      tier, slowStorage, previewLongSidePlaying: 960, previewLongSidePaused: 1920,
      frameCacheBytes: 192 * 1024 * 1024, maxDecoderReaders: 4, backgroundJobs: slowStorage ? 1 : 2,
      smartCache, maxModelBytes: 120 * 1024 * 1024, proxyKeyFrameSec: 0.25, opfsMaxBytes: 2 * 1024 * 1024 * 1024,
    };
  }
  return {
    tier, slowStorage, previewLongSidePlaying: 0, previewLongSidePaused: 0,
    frameCacheBytes: 384 * 1024 * 1024, maxDecoderReaders: 4, backgroundJobs: slowStorage ? 1 : 3,
    smartCache, maxModelBytes: Number.POSITIVE_INFINITY, proxyKeyFrameSec: 0.1, opfsMaxBytes: 2 * 1024 * 1024 * 1024,
  };
}

function readUrlOverride(): { tier: DeviceTier | null; slowStorage: boolean } {
  try {
    if (typeof window === 'undefined' || !window.location?.search) return { tier: null, slowStorage: false };
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get('excatTier');
    const tier: DeviceTier | null = t === 'low' || t === 'mid' || t === 'high' ? t : null;
    return { tier, slowStorage: sp.get('excatSlowStorage') === '1' };
  } catch { return { tier: null, slowStorage: false }; }
}

function runCpuMicroBench(): number {
  const buf = new Uint8ClampedArray(640 * 360 * 4);
  for (let i = 0; i < buf.length; i += 4) { buf[i] = 120; buf[i + 1] = 140; buf[i + 2] = 100; buf[i + 3] = 255; }
  const fx = [{ instanceId: 'b', effectId: 'color:adjust', category: 'color' as const, params: { exposure: 0.2, contrast: 0.1, saturation: 0.1, temperature: 0 } }];
  const times: number[] = [];
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  for (let k = 0; k < 3; k += 1) {
    const t0 = now();
    applyColorEffectsToRgba(buf, 640, 360, fx);
    times.push(now() - t0);
  }
  times.sort((a, b) => a - b);
  return times[1] ?? times[0] ?? 0;
}

function notify(): void {
  if (typeof globalThis !== 'undefined') {
    (globalThis as Record<string, unknown>).__EXCAT_TIER__ = { budget: getTierBudget(), benchMs: lastBenchMs, override: userOverride };
  }
  for (const fn of listeners) fn();
}

export function getTierOverride(): DeviceTier | null { return userOverride; }

export function getTierBudget(): TierBudget {
  const url = readUrlOverride();
  if (url.tier) return budgetFor(url.tier, url.slowStorage || Boolean(measuredBudget?.slowStorage));
  if (userOverride) return budgetFor(userOverride, url.slowStorage || Boolean(measuredBudget?.slowStorage));
  if (measuredBudget) return url.slowStorage ? budgetFor(measuredBudget.tier, true) : measuredBudget;
  return budgetFor('low', url.slowStorage);
}

export function setTierOverride(tier: DeviceTier | null): void {
  userOverride = tier;
  try {
    if (typeof localStorage !== 'undefined') {
      if (tier) localStorage.setItem(STORAGE_KEY, JSON.stringify({ override: tier }));
      else if (measuredBudget) localStorage.setItem(STORAGE_KEY, JSON.stringify({ measured: measuredBudget, benchMs: lastBenchMs }));
      else localStorage.removeItem(STORAGE_KEY);
    }
  } catch { /* ignore */ }
  notify();
}

export function subscribeTier(fn: () => void): () => void { listeners.add(fn); return () => listeners.delete(fn); }
export function getPerfTelemetry(): PerfTelemetry { return telemetry; }
export function publishRenderTelemetry(next: Partial<PerfTelemetry>): void {
  let heapMb: number | null = telemetry.heapMb;
  try {
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    if (mem && typeof mem.usedJSHeapSize === 'number') heapMb = Math.round(mem.usedJSHeapSize / (1024 * 1024));
  } catch { /* ignore */ }
  telemetry = { ...telemetry, ...next, heapMb };
  notify();
}

export async function initDeviceTier(forceRebench = false): Promise<TierBudget> {
  if (initPromise && !forceRebench) return initPromise;
  initPromise = (async () => {
    try {
      if (!forceRebench && typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { override?: DeviceTier; measured?: TierBudget; benchMs?: number };
          if (parsed.override === 'low' || parsed.override === 'mid' || parsed.override === 'high') userOverride = parsed.override;
          if (parsed.measured?.tier) {
            measuredBudget = parsed.measured;
            lastBenchMs = parsed.benchMs ?? 0;
            notify();
            return getTierBudget();
          }
        }
      }
    } catch { /* ignore */ }
    const cores = typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 4;
    const memGb = typeof navigator !== 'undefined' ? (navigator as unknown as { deviceMemory?: number }).deviceMemory : undefined;
    lastBenchMs = runCpuMicroBench();
    const st = await measureStorageSpeed();
    const tier = classifyTier({ memGb, cores, benchMs: lastBenchMs, slowStorage: st.slowStorage });
    measuredBudget = budgetFor(tier, st.slowStorage);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ override: userOverride ?? undefined, measured: measuredBudget, benchMs: lastBenchMs }));
      }
    } catch { /* ignore */ }
    notify();
    return getTierBudget();
  })();
  return initPromise;
}
