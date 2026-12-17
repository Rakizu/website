// SPDX-License-Identifier: MIT
'use client';

import { getCoreExecutionProfile, getTierBudget, publishRenderTelemetry, recordGovernorFrameMs } from '@/lib/excat/core/device-tier';
import { ticksToSeconds, type Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument } from '@/lib/excat/core/types';
import type { DecodeQualityMode, MediaFramePool } from '@/lib/excat/media/frame-decoder';
import type { LiveVideoPool } from '@/lib/excat/media/live-video-pool';
import { planFrame, type FramePlan } from '@/lib/excat/render/frame-planner';
import { acquireSyncSourcesWithSubComps, type SyncAcquireResult } from './transport-lookahead';
import type { PreviewQualityMode } from './useExcatTransport';

export type { SyncAcquireResult };
export const tryAcquireSyncSources = acquireSyncSourcesWithSubComps;

export function resolveAdaptiveLongSide(quality: PreviewQualityMode, playing: boolean, autoDownstep = 0): number {
  const b = getTierBudget();
  const profile = getCoreExecutionProfile();
  if (quality === 'proxy') return Math.min(640, b.previewLongSidePlaying > 0 ? b.previewLongSidePlaying : 640);
  if (quality === 'half') return 960;
  if (quality === 'full') return 0;

  if (profile.internalScale >= 0.99 && autoDownstep === 0) return 0;
  const targetRef = profile.tier === 'low' ? (playing ? b.previewLongSidePlaying : b.previewLongSidePaused) : profile.tier === 'mid' ? (playing ? 1280 : 1920) : Math.round(1920 * profile.internalScale);
  if (autoDownstep <= 0) return targetRef;
  return Math.max(480, Math.round((targetRef || 1280) * Math.pow(0.75, autoDownstep)));
}

export function scaleDimensionsToLongSide(width: number, height: number, maxLongSide: number): { readonly width: number; readonly height: number } {
  const w = Math.max(2, Math.round(width));
  const h = Math.max(2, Math.round(height));
  if (maxLongSide <= 0 || Math.max(w, h) <= maxLongSide) return { width: w, height: h };
  const scale = maxLongSide / Math.max(w, h);
  return { width: Math.max(160, Math.round((w * scale) / 2) * 2), height: Math.max(90, Math.round((h * scale) / 2) * 2) };
}

export function stepDownQualityMode(cur: PreviewQualityMode): PreviewQualityMode {
  if (cur === 'full' || cur === 'auto') return 'half';
  return 'proxy';
}

export function startLongTaskDownstepMonitor(onDownstep: () => void): () => void {
  if (typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') return () => {};
  const supported = (PerformanceObserver as unknown as { supportedEntryTypes?: readonly string[] }).supportedEntryTypes;
  if (supported && !supported.includes('longtask')) return () => {};
  let stamps: number[] = [];
  try {
    const obs = new PerformanceObserver((list) => {
      const now = performance.now();
      for (const entry of list.getEntries()) if (entry.duration >= 50) stamps.push(now);
      stamps = stamps.filter((t) => now - t <= 2000);
      if (stamps.length >= 3) { stamps = []; onDownstep(); }
    });
    obs.observe({ entryTypes: ['longtask'] });
    return () => obs.disconnect();
  } catch { return () => {}; }
}

export class RenderTelemetryReporter {
  private windowStartMs = 0;
  private frames = 0;
  private sumRenderMs = 0;
  private readonly onWindowSample?: (avgRenderMs: number, fps: number) => void;

  constructor(onWindowSample?: (avgRenderMs: number, fps: number) => void) {
    this.onWindowSample = onWindowSample;
  }

  reset(): void {
    this.windowStartMs = 0;
    this.frames = 0;
    this.sumRenderMs = 0;
  }

  recordFrame(renderMs: number, longSide: number, droppedFrames: number, playing = false): void {
    recordGovernorFrameMs(renderMs, playing);
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.windowStartMs === 0) this.windowStartMs = now;
    this.frames += 1;
    this.sumRenderMs += Math.max(0, renderMs);
    const elapsedMs = now - this.windowStartMs;
    if (elapsedMs >= 1000) {
      const fps = Math.round((this.frames * 1000) / Math.max(1, elapsedMs));
      const avgMs = Number((this.sumRenderMs / Math.max(1, this.frames)).toFixed(1));
      publishRenderTelemetry({ fps, renderMs: avgMs, longSide, droppedFrames });
      this.onWindowSample?.(avgMs, fps);
      this.windowStartMs = now;
      this.frames = 0;
      this.sumRenderMs = 0;
    }
  }
}

export function buildAdaptiveFramePlan(
  doc: ExcatDocument, target: Tick, pq: PreviewQualityMode, playing: boolean, resting: boolean, downstep: number
): { readonly plan: FramePlan; readonly mode: DecodeQualityMode; readonly capLongSide: number } {
  const rawPlan = planFrame(doc, target);
  const capLongSide = resolveAdaptiveLongSide(pq, playing, downstep);
  const mode: DecodeQualityMode = pq === 'full' ? 'original' : pq === 'proxy' ? 'proxy' : resting ? 'original' : 'proxy';
  return { plan: rawPlan, mode, capLongSide };
}

export function prewarmActiveVideoLayers(doc: ExcatDocument, target: Tick, pool: MediaFramePool, liveVideos: LiveVideoPool, preferProxy = true): void {
  const seq = doc.sequences[doc.activeSequenceId];
  const plan = planFrame(doc, target);
  for (const layer of plan.layers) {
    if (layer.kind !== 'media' || !layer.mediaId) continue;
    const clip = seq?.clips[layer.clipId];
    if (doc.media[layer.mediaId]?.kind !== 'video' || clip?.reversed) continue;
    const blob = pool.getMediaBlob(layer.mediaId, preferProxy);
    if (blob) liveVideos.prewarmAt(layer.clipId, layer.mediaId, blob, ticksToSeconds(layer.sourceTime));
  }
}
