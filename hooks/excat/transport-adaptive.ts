// SPDX-License-Identifier: MIT
'use client';

import { getTierBudget, publishRenderTelemetry } from '@/lib/excat/core/device-tier';
import { sampleSpeedAt } from '@/lib/excat/core/keyframes';
import { ticksToSeconds, type Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument } from '@/lib/excat/core/types';
import type { DecodeQualityMode, MediaFramePool } from '@/lib/excat/media/frame-decoder';
import type { LiveVideoPool } from '@/lib/excat/media/live-video-pool';
import { planFrame, type FramePlan } from '@/lib/excat/render/frame-planner';
import type { PreviewQualityMode } from './useExcatTransport';

export function resolveAdaptiveLongSide(
  quality: PreviewQualityMode,
  playing: boolean,
  autoDownstep = 0
): number {
  const b = getTierBudget();
  if (quality === 'proxy') return b.previewLongSidePlaying > 0 ? Math.min(640, b.previewLongSidePlaying) : 640;
  if (quality === 'half') {
    const base = b.previewLongSidePaused > 0 ? Math.min(960, b.previewLongSidePaused) : 960;
    return playing && b.previewLongSidePlaying > 0 ? Math.min(base, b.previewLongSidePlaying) : base;
  }
  if (quality === 'full') return b.previewLongSidePaused;

  const base = playing ? b.previewLongSidePlaying : b.previewLongSidePaused;
  if (autoDownstep <= 0) return base;
  const ref = base > 0 ? base : 1920;
  return Math.max(480, Math.round(ref * Math.pow(0.7, autoDownstep)));
}

export function scaleDimensionsToLongSide(width: number, height: number, maxLongSide: number): { readonly width: number; readonly height: number } {
  const w = Math.max(2, Math.round(width));
  const h = Math.max(2, Math.round(height));
  if (maxLongSide <= 0 || Math.max(w, h) <= maxLongSide) return { width: w, height: h };
  const scale = maxLongSide / Math.max(w, h);
  const sw = Math.max(160, Math.round((w * scale) / 2) * 2);
  const sh = Math.max(90, Math.round((h * scale) / 2) * 2);
  return { width: sw, height: sh };
}

export function stepDownQualityMode(cur: PreviewQualityMode): PreviewQualityMode {
  if (cur === 'full') return 'half';
  if (cur === 'auto') return 'half';
  if (cur === 'half') return 'proxy';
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
      for (const entry of list.getEntries()) {
        if (entry.duration >= 50) stamps.push(now);
      }
      stamps = stamps.filter((t) => now - t <= 2000);
      if (stamps.length >= 3) {
        stamps = [];
        onDownstep();
      }
    });
    obs.observe({ entryTypes: ['longtask'] });
    return () => obs.disconnect();
  } catch {
    return () => {};
  }
}

export class RenderTelemetryReporter {
  private windowStartMs = 0;
  private frames = 0;
  private sumRenderMs = 0;

  recordFrame(renderMs: number, longSide: number, droppedFrames: number): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.windowStartMs === 0) this.windowStartMs = now;
    this.frames += 1;
    this.sumRenderMs += Math.max(0, renderMs);
    const elapsedMs = now - this.windowStartMs;
    if (elapsedMs >= 1000) {
      const fps = Math.round((this.frames * 1000) / Math.max(1, elapsedMs));
      const avgMs = Number((this.sumRenderMs / Math.max(1, this.frames)).toFixed(1));
      publishRenderTelemetry({ fps, renderMs: avgMs, longSide, droppedFrames });
      this.windowStartMs = now;
      this.frames = 0;
      this.sumRenderMs = 0;
    }
  }
}

export function buildAdaptiveFramePlan(
  doc: ExcatDocument,
  target: Tick,
  pq: PreviewQualityMode,
  playing: boolean,
  resting: boolean,
  downstep: number
): { readonly plan: FramePlan; readonly mode: DecodeQualityMode; readonly capLongSide: number } {
  const rawPlan = planFrame(doc, target);
  const capLongSide = resolveAdaptiveLongSide(pq, playing, downstep);
  const scaled = scaleDimensionsToLongSide(rawPlan.width, rawPlan.height, capLongSide);
  const mode: DecodeQualityMode = pq === 'full' ? 'original' : pq === 'proxy' ? 'proxy' : resting ? 'original' : 'proxy';
  return { plan: { ...rawPlan, width: scaled.width, height: scaled.height }, mode, capLongSide };
}

export type SyncAcquireResult =
  | { readonly status: 'ready'; readonly sources: Map<string, CanvasImageSource> }
  | { readonly status: 'warming' | 'fallback' };

export function tryAcquireSyncSources(
  doc: ExcatDocument,
  plan: FramePlan,
  mode: DecodeQualityMode,
  capLongSide: number,
  shuttleRate: number,
  pool: MediaFramePool,
  liveVideos: LiveVideoPool
): SyncAcquireResult {
  const seq = doc.sequences[doc.activeSequenceId];
  const sources = new Map<string, CanvasImageSource>();
  for (const layer of plan.layers) {
    if (layer.kind !== 'media' || !layer.mediaId) continue;
    const clip = seq?.clips[layer.clipId];
    const tSec = ticksToSeconds(layer.sourceTime);
    const media = doc.media[layer.mediaId];
    if (media?.kind === 'video' && !clip?.reversed && shuttleRate > 0) {
      const blob = pool.getMediaBlob(layer.mediaId, mode === 'proxy');
      if (!blob) return { status: 'fallback' };
      const rate = Math.max(0.25, Math.min(4, sampleSpeedAt(clip?.speed ?? { kind: 'constant', rate: 1 }, layer.progress) * shuttleRate));
      const vid = liveVideos.acquireLiveFrame({ clipId: layer.clipId, mediaId: layer.mediaId, blob, targetSec: tSec, rate });
      if (vid) { sources.set(layer.clipId, vid as unknown as CanvasImageSource); continue; }
      const peekVideo = pool.peekFrame(layer.mediaId, tSec, mode, capLongSide > 0 ? capLongSide : undefined);
      if (peekVideo) { sources.set(layer.clipId, peekVideo); continue; }
      return { status: liveVideos.hasPendingSlot(layer.clipId, layer.mediaId) ? 'warming' : 'fallback' };
    }
    const peeked = pool.peekFrame(layer.mediaId, tSec, mode, capLongSide > 0 ? capLongSide : undefined);
    if (!peeked) return { status: 'fallback' };
    sources.set(layer.clipId, peeked);
  }
  return { status: 'ready', sources };
}

export function prewarmActiveVideoLayers(doc: ExcatDocument, target: Tick, pool: MediaFramePool, liveVideos: LiveVideoPool): void {
  const seq = doc.sequences[doc.activeSequenceId];
  const plan = planFrame(doc, target);
  for (const layer of plan.layers) {
    if (layer.kind !== 'media' || !layer.mediaId) continue;
    const clip = seq?.clips[layer.clipId];
    if (doc.media[layer.mediaId]?.kind !== 'video' || clip?.reversed) continue;
    const blob = pool.getMediaBlob(layer.mediaId, false);
    if (blob) liveVideos.prewarmAt(layer.clipId, layer.mediaId, blob, ticksToSeconds(layer.sourceTime));
  }
}
