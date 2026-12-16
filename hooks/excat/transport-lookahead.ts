// SPDX-License-Identifier: MIT
'use client';

import { getCoreExecutionProfile } from '@/lib/excat/core/device-tier';
import { sampleSpeedAt } from '@/lib/excat/core/keyframes';
import { asLen, secondsToTicks, ticksToSeconds, type Tick } from '@/lib/excat/core/ticks';
import type { ExcatDocument } from '@/lib/excat/core/types';
import type { DecodeQualityMode, MediaFramePool } from '@/lib/excat/media/frame-decoder';
import type { LiveVideoPool } from '@/lib/excat/media/live-video-pool';
import type { FramePlan } from '@/lib/excat/render/frame-planner';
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

/** Pre-warms upcoming cuts & transition B clips inside [playhead, playhead + lookaheadSec]. */
export function prewarmUpcomingTimelineWindow(
  doc: ExcatDocument,
  playhead: Tick,
  pool: MediaFramePool,
  liveVideos: LiveVideoPool
): void {
  const seq = doc.sequences[doc.activeSequenceId];
  if (!seq) return;
  const profile = getCoreExecutionProfile();
  const horizonEnd = playhead + secondsToTicks(profile.lookaheadSec);
  const candidates = Object.values(seq.clips)
    .filter((c) => !c.disabled && c.kind === 'media' && c.mediaId && !c.reversed && c.start + c.length > playhead && c.start <= horizonEnd)
    .sort((a, b) => a.start - b.start)
    .slice(0, profile.maxLiveVideoSlots);

  for (const clip of candidates) {
    if (!clip.mediaId || doc.media[clip.mediaId]?.kind !== 'video') continue;
    const blob = pool.getMediaBlob(clip.mediaId, false);
    if (!blob) continue;
    const startSec = ticksToSeconds(clip.sourceIn) + (playhead > clip.start ? ticksToSeconds(asLen(playhead - clip.start)) : 0);
    liveVideos.prewarmAt(clip.id, clip.mediaId, blob, Math.max(0, startSec));
  }
}
