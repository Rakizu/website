// SPDX-License-Identifier: MIT
'use client';

import { getCoreExecutionProfile } from '@/lib/excat/core/device-tier';
import { sampleSpeedAt } from '@/lib/excat/core/keyframes';
import { secondsToTicks, ticksToSeconds, type Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument } from '@/lib/excat/core/types';
import type { DecodeQualityMode, MediaFramePool } from '@/lib/excat/media/frame-decoder';
import type { LiveVideoPool } from '@/lib/excat/media/live-video-pool';
import { planFrame, type FramePlan } from '@/lib/excat/render/frame-planner';
import { collectAllPlanMediaLayers } from '@/lib/excat/render/plan-media-collector';

export type SyncAcquireResult =
  | { readonly status: 'ready'; readonly sources: Map<string, CanvasImageSource> }
  | { readonly status: 'warming' | 'fallback' };

export function acquireSyncSourcesWithSubComps(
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
  const mediaLayers = collectAllPlanMediaLayers(plan);
  const activeVideoIds = new Set<string>();
  for (const l of mediaLayers) {
    if (!l.mediaId || doc.media[l.mediaId]?.kind !== 'video') continue;
    const clip = seq?.clips[l.clipId];
    if (!clip?.reversed && shuttleRate > 0) activeVideoIds.add(l.clipId);
  }
  liveVideos.setActiveClipIds(activeVideoIds);

  for (const layer of mediaLayers) {
    if (!layer.mediaId) continue;
    const clip = seq?.clips[layer.clipId];
    const tSec = ticksToSeconds(layer.sourceTime);
    const media = doc.media[layer.mediaId];
    if (media?.kind === 'video' && !clip?.reversed && shuttleRate > 0) {
      const blob = pool.getMediaBlob(layer.mediaId, mode === 'proxy');
      if (!blob) return { status: 'fallback' };
      const rate = Math.max(0.25, Math.min(4, sampleSpeedAt(clip?.speed ?? { kind: 'constant', rate: 1 }, layer.progress) * shuttleRate));
      const vid = liveVideos.acquireLiveFrame({ clipId: layer.clipId, mediaId: layer.mediaId, blob, targetSec: tSec, rate });
      if (vid) { sources.set(layer.clipId, vid as unknown as CanvasImageSource); continue; }
      const peekVideo = pool.peekFrame(layer.mediaId, tSec, mode, capLongSide > 0 ? capLongSide : undefined) ?? pool.peekAnyCachedFrame(layer.mediaId, tSec);
      if (peekVideo) { sources.set(layer.clipId, peekVideo); continue; }
      const slotAlive = liveVideos.isSlotHealthy(layer.clipId, layer.mediaId) || liveVideos.hasPendingSlot(layer.clipId, layer.mediaId);
      return { status: slotAlive ? 'warming' : 'fallback' };
    }
    const peeked = pool.peekFrame(layer.mediaId, tSec, mode, capLongSide > 0 ? capLongSide : undefined);
    if (!peeked) return { status: 'fallback' };
    sources.set(layer.clipId, peeked);
  }
  return { status: 'ready', sources };
}

/** Pre-warms upcoming cuts & transition B clips without ever evicting active playing slots. */
export function prewarmUpcomingTimelineWindow(
  doc: ExcatDocument,
  playhead: Tick,
  pool: MediaFramePool,
  liveVideos: LiveVideoPool,
  preferProxy = true
): void {
  const seq = doc.sequences[doc.activeSequenceId];
  if (!seq) return;
  const profile = getCoreExecutionProfile();
  const activePlan = planFrame(doc, playhead);
  const activeIds = new Set<string>();
  for (const l of collectAllPlanMediaLayers(activePlan)) {
    if (l.mediaId && doc.media[l.mediaId]?.kind === 'video') activeIds.add(l.clipId);
  }
  liveVideos.setActiveClipIds(activeIds);
  const spare = Math.max(0, profile.maxLiveVideoSlots - activeIds.size);
  if (spare === 0) return;

  const horizonEnd = playhead + secondsToTicks(profile.lookaheadSec);
  const candidates = Object.values(seq.clips)
    .filter((c) => !c.disabled && !activeIds.has(c.id) && c.kind === 'media' && c.mediaId && !c.reversed && c.start > playhead && c.start <= horizonEnd)
    .sort((a, b) => a.start - b.start)
    .slice(0, spare);

  for (const clip of candidates) {
    if (!clip.mediaId || doc.media[clip.mediaId]?.kind !== 'video') continue;
    const blob = pool.getMediaBlob(clip.mediaId, preferProxy);
    if (!blob) continue;
    liveVideos.prewarmAt(clip.id, clip.mediaId, blob, Math.max(0, ticksToSeconds(clip.sourceIn)));
  }
}
