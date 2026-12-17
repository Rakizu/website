// SPDX-License-Identifier: MIT

export type PerformanceTier = 'low' | 'mid' | 'high';

export interface CoreExecutionProfile {
  readonly tier: PerformanceTier;
  readonly autoMode: boolean;
  readonly logicalCores: number;
  readonly warmWorkerCount: number;
  readonly playbackWorkerCap: number;
  readonly targetFps: 30 | 60 | 120;
  readonly shaderLod: 0 | 1 | 2;
  readonly internalScale: number;
  readonly lookaheadSec: number;
  readonly maxLiveVideoSlots: number;
  readonly particleScale: number;
  readonly cutoutMaskWidth: number;
}

export function detectLogicalCores(): number {
  const n = typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
    ? navigator.hardwareConcurrency
    : 4;
  if (!Number.isFinite(n) || n <= 0) return 4;
  return Math.max(2, Math.min(32, Math.round(n)));
}

export function buildCoreExecutionProfile(
  tier: PerformanceTier,
  autoMode: boolean,
  logicalCores = detectLogicalCores(),
  governorLevel = 0
): CoreExecutionProfile {
  const cores = Math.max(2, Math.min(32, Math.round(logicalCores)));
  if (tier === 'low') {
    return {
      tier, autoMode, logicalCores: cores,
      warmWorkerCount: 1, playbackWorkerCap: 0, targetFps: 30, shaderLod: 0,
      internalScale: 0.5, lookaheadSec: 0.8, maxLiveVideoSlots: 2, particleScale: 0.5, cutoutMaskWidth: 160,
    };
  }
  if (tier === 'mid') {
    const down = autoMode && governorLevel > 0 ? 1 : 0;
    return {
      tier, autoMode, logicalCores: cores,
      warmWorkerCount: Math.max(1, Math.min(3, cores - 2)),
      playbackWorkerCap: down > 0 ? 0 : 1,
      targetFps: down > 0 ? 30 : 60,
      shaderLod: down > 0 ? 0 : 1,
      internalScale: down > 0 ? 0.5 : 0.75,
      lookaheadSec: 1.5, maxLiveVideoSlots: 4, particleScale: down > 0 ? 0.7 : 1.0, cutoutMaskWidth: 256,
    };
  }
  const lvl = autoMode ? Math.max(0, Math.min(2, governorLevel)) : 0;
  return {
    tier, autoMode, logicalCores: cores,
    warmWorkerCount: Math.max(2, Math.min(12, cores - 1)),
    playbackWorkerCap: lvl > 0 ? 1 : Math.max(1, Math.min(4, cores - 3)),
    targetFps: lvl >= 2 ? 30 : lvl === 1 ? 60 : cores >= 8 ? 120 : 60,
    shaderLod: (2 - lvl) as 0 | 1 | 2,
    internalScale: lvl === 0 ? 1.0 : lvl === 1 ? 0.75 : 0.5,
    lookaheadSec: 2.5, maxLiveVideoSlots: 6, particleScale: lvl === 0 ? 1.5 : 1.0, cutoutMaskWidth: lvl === 0 ? 320 : 256,
  };
}

/** Closed-loop rolling 30-frame p95 governor with anti-oscillation hysteresis. */
export class ClosedLoopFrameGovernor {
  private readonly samples: number[] = [];
  private level = 0;
  private coolDownFrames = 0;
  private lastP95Ms = 0;

  get governorLevel(): number { return this.level; }
  get p95Ms(): number { return this.lastP95Ms; }
  shouldPreemptWorkers(): boolean { return this.lastP95Ms > 12; }

  recordFrame(renderMs: number, budgetMs = 16.6, allowRecover = true): boolean {
    if (!Number.isFinite(renderMs) || renderMs < 0) return false;
    this.samples.push(renderMs);
    if (this.samples.length > 30) this.samples.shift();
    if (this.samples.length < 15) return false;
    const sorted = [...this.samples].sort((a, b) => a - b);
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
    this.lastP95Ms = p95;

    if (p95 > budgetMs * 0.78 && this.level < 2 && this.samples.length >= 30) {
      this.level += 1;
      this.samples.length = 0;
      this.coolDownFrames = 0;
      return true;
    }
    if (allowRecover && p95 < budgetMs * 0.45 && this.level > 0) {
      this.coolDownFrames += 1;
      if (this.coolDownFrames >= 90) {
        this.level -= 1;
        this.coolDownFrames = 0;
        this.samples.length = 0;
        return true;
      }
    } else {
      this.coolDownFrames = 0;
    }
    return false;
  }

  recoverOnRest(budgetMs = 16.6): boolean {
    if (this.level <= 0) return false;
    this.level = this.lastP95Ms < budgetMs * 0.6 ? 0 : this.level - 1;
    this.coolDownFrames = 0;
    this.samples.length = 0;
    return true;
  }

  reset(): void {
    this.samples.length = 0;
    this.level = 0;
    this.coolDownFrames = 0;
    this.lastP95Ms = 0;
  }
}
